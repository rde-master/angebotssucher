import fs from 'node:fs';
import { sql } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { getDataDir, pfade } from '../pfade';

export type Speicherplatz = {
	datenbank: number;
	mails: number;
	anhaenge: number;
	gesamt: number;
	datentraeger: { frei: number; gesamt: number; freiProzent: number } | null;
	warnung: boolean;
	projekte: { id: number; titel: string; status: string; bytes: number; dateien: number }[];
};

function dateigroesse(pfad: string): number {
	try {
		return fs.statSync(pfad).size;
	} catch {
		return 0;
	}
}

/** Freier Platz auf dem Datenträger des Datenverzeichnisses. */
export function datentraeger(): Speicherplatz['datentraeger'] {
	try {
		const s = fs.statfsSync(getDataDir());
		const gesamt = s.blocks * s.bsize;
		const frei = s.bavail * s.bsize;
		return { frei, gesamt, freiProzent: gesamt ? (frei / gesamt) * 100 : 100 };
	} catch {
		return null;
	}
}

/** Warnung, wenn weniger als 10 % frei sind. */
export function wenigSpeicher(): boolean {
	const d = datentraeger();
	return !!d && d.freiProzent < 10;
}

/**
 * Belegter Platz: Datenbank, Mails (Rohdaten) und Anhänge (alle übrigen Dateien), insgesamt und
 * je Projekt (Dateien, die mit Mails, Anhängen oder Angeboten des Projekts verknüpft sind).
 */
export function speicherplatz(): Speicherplatz {
	const db = getDb();
	const dbDatei = pfade.datenbank();
	const datenbank = ['', '-wal', '-shm'].reduce((s, e) => s + dateigroesse(dbDatei + e), 0);

	const summen = db.get<{ mails: number | null; alle: number | null }>(sql`
		select
			(select sum(d.groesse) from datei d where d.id in (select roh_datei_id from mail where roh_datei_id is not null)) as mails,
			(select sum(groesse) from datei) as alle`);
	const mails = summen?.mails ?? 0;
	const anhaenge = Math.max(0, (summen?.alle ?? 0) - mails);

	const projekte = db.all<{
		id: number;
		titel: string;
		status: string;
		bytes: number | null;
		dateien: number;
	}>(sql`
		with verknuepft(projekt_id, datei_id) as (
			select projekt_id, roh_datei_id from mail where projekt_id is not null and roh_datei_id is not null
			union select m.projekt_id, ma.datei_id from mail_anhang ma join mail m on m.id = ma.mail_id where m.projekt_id is not null
			union select projekt_id, datei_id from projekt_anhang
			union select pf.projekt_id, ad.datei_id from angebot_datei ad
				join angebot a on a.id = ad.angebot_id
				join projekt_firma pf on pf.id = a.projekt_firma_id
		)
		select p.id, p.titel, p.status, sum(d.groesse) as bytes, count(d.id) as dateien
		from projekt p
		left join verknuepft v on v.projekt_id = p.id
		left join datei d on d.id = v.datei_id
		group by p.id
		order by bytes desc nulls last, p.titel`);

	const d = datentraeger();
	return {
		datenbank,
		mails,
		anhaenge,
		gesamt: datenbank + mails + anhaenge,
		datentraeger: d,
		warnung: !!d && d.freiProzent < 10,
		projekte: projekte.map((p) => ({ ...p, bytes: p.bytes ?? 0 }))
	};
}
