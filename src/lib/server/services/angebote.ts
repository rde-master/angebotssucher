import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { angebot, angebotDatei, datei } from '../db/schema';
import { euro } from '#lib/format.js';
import { protokolliere, type Quelle } from './aktivitaet';
import { getEinstellung, setEinstellung, type Kriterium, type KriteriumTyp } from './einstellungen';
import { projektFirmaHolen, statusAutomatik } from './projekte';

export type Angebot = typeof angebot.$inferSelect;
export type AngebotDatei = { angebotId: number; id: string; name: string; mime: string };
export type AngebotMitDateien = Angebot & { dateien: AngebotDatei[] };

export type AngebotEingabe = {
	bezeichnung: string;
	bruttoCent: number;
	nettoCent?: number | null;
	mwstCent?: number | null;
	gueltigBis?: string | null;
	datum?: string | null;
	kriterien?: Record<string, string | number | null>;
};

export function angeboteDerFirma(projektFirmaId: number): AngebotMitDateien[] {
	const db = getDb();
	const liste = db
		.select()
		.from(angebot)
		.where(eq(angebot.projektFirmaId, projektFirmaId))
		.orderBy(desc(angebot.aktuell), desc(angebot.datum), desc(angebot.id))
		.all();
	const dateien = liste.length
		? db
				.select({
					angebotId: angebotDatei.angebotId,
					id: datei.id,
					name: datei.name,
					mime: datei.mime
				})
				.from(angebotDatei)
				.innerJoin(datei, eq(datei.id, angebotDatei.dateiId))
				.where(
					inArray(
						angebotDatei.angebotId,
						liste.map((a) => a.id)
					)
				)
				.orderBy(asc(datei.name))
				.all()
		: [];
	return liste.map((a) => ({ ...a, dateien: dateien.filter((d) => d.angebotId === a.id) }));
}

export function angebotHolen(id: number): Angebot | null {
	return getDb().select().from(angebot).where(eq(angebot.id, id)).get() ?? null;
}

function pruefe(e: AngebotEingabe) {
	if (!Number.isFinite(e.bruttoCent) || e.bruttoCent < 0) {
		throw new Error('Bitte einen gültigen Bruttobetrag angeben.');
	}
}

/**
 * Legt ein Angebot an. Das neue Angebot wird „aktuell“ (andere der Firma nicht mehr).
 * Optional wird der Status auf „Angebot liegt vor“ gesetzt.
 */
export function angebotAnlegen(
	projektFirmaId: number,
	e: AngebotEingabe,
	optionen: {
		dateiIds?: string[];
		mailId?: number | null;
		statusSetzen?: boolean;
		quelle?: Quelle;
	} = {}
): Angebot {
	pruefe(e);
	const pf = projektFirmaHolen(projektFirmaId);
	if (!pf) throw new Error('Firma im Projekt nicht gefunden.');
	const db = getDb();
	const neu = db.transaction(() => {
		db.update(angebot)
			.set({ aktuell: false })
			.where(eq(angebot.projektFirmaId, projektFirmaId))
			.run();
		const a = db
			.insert(angebot)
			.values({
				projektFirmaId,
				bezeichnung: e.bezeichnung.trim() || 'Angebot',
				bruttoCent: Math.round(e.bruttoCent),
				nettoCent: e.nettoCent ?? null,
				mwstCent: e.mwstCent ?? null,
				gueltigBis: e.gueltigBis ?? null,
				datum: e.datum ?? new Date().toISOString().slice(0, 10),
				kriterien: e.kriterien ?? {},
				aktuell: true,
				mailId: optionen.mailId ?? null
			})
			.returning()
			.get();
		for (const dateiId of new Set(optionen.dateiIds ?? [])) {
			db.insert(angebotDatei).values({ angebotId: a.id, dateiId }).run();
		}
		return a;
	});
	protokolliere({
		typ: 'angebot',
		text: `Angebot von ${pf.firmaName}: ${neu.bezeichnung} über ${euro(neu.bruttoCent)}`,
		projektId: pf.projektId,
		firmaId: pf.firmaId,
		projektFirmaId,
		quelle: optionen.quelle ?? 'ui'
	});
	if (optionen.statusSetzen) statusAutomatik(projektFirmaId, 'angebot');
	return neu;
}

export function angebotAktualisieren(id: number, e: AngebotEingabe) {
	pruefe(e);
	getDb()
		.update(angebot)
		.set({
			bezeichnung: e.bezeichnung.trim() || 'Angebot',
			bruttoCent: Math.round(e.bruttoCent),
			nettoCent: e.nettoCent ?? null,
			mwstCent: e.mwstCent ?? null,
			gueltigBis: e.gueltigBis ?? null,
			datum: e.datum ?? null,
			...(e.kriterien ? { kriterien: e.kriterien } : {}),
			aktualisiertAm: new Date().toISOString()
		})
		.where(eq(angebot.id, id))
		.run();
}

/** Markiert ein Angebot als „aktuell“ (zählt im Vergleich). */
export function angebotAktuellSetzen(id: number) {
	const a = angebotHolen(id);
	if (!a) return;
	const db = getDb();
	db.transaction(() => {
		db.update(angebot)
			.set({ aktuell: false })
			.where(and(eq(angebot.projektFirmaId, a.projektFirmaId), ne(angebot.id, id)))
			.run();
		db.update(angebot).set({ aktuell: true }).where(eq(angebot.id, id)).run();
	});
}

/** Löscht ein Angebot; war es aktuell, wird das neueste verbleibende aktuell. */
export function angebotLoeschen(id: number) {
	const a = angebotHolen(id);
	if (!a) return;
	const db = getDb();
	db.delete(angebot).where(eq(angebot.id, id)).run();
	if (a.aktuell) {
		const naechstes = db
			.select({ id: angebot.id })
			.from(angebot)
			.where(eq(angebot.projektFirmaId, a.projektFirmaId))
			.orderBy(desc(angebot.datum), desc(angebot.id))
			.get();
		if (naechstes) angebotAktuellSetzen(naechstes.id);
	}
}

export function angebotDateiHinzufuegen(angebotId: number, dateiId: string) {
	getDb().insert(angebotDatei).values({ angebotId, dateiId }).onConflictDoNothing().run();
}

/** Liest die weiteren Kriterien (Felder `k_<schlüssel>`) aus einem Formular. */
export function kriterienAusFormular(fd: FormData): Record<string, string | number | null> {
	const ergebnis: Record<string, string | number | null> = {};
	for (const k of getEinstellung('angebot.kriterien')) {
		const roh = fd.get(`k_${k.schluessel}`);
		const v = typeof roh === 'string' ? roh.trim() : '';
		if (!v) continue;
		if (k.typ === 'zahl') {
			const n = Number(v.replace(',', '.'));
			if (Number.isFinite(n)) ergebnis[k.schluessel] = n;
		} else if (k.typ === 'bewertung') {
			const n = Number(v);
			if (Number.isInteger(n) && n >= 1 && n <= 5) ergebnis[k.schluessel] = n;
		} else if (k.typ === 'datum') {
			if (/^\d{4}-\d{2}-\d{2}$/.test(v)) ergebnis[k.schluessel] = v;
		} else {
			ergebnis[k.schluessel] = v.slice(0, 500);
		}
	}
	return ergebnis;
}

export const KRITERIUM_TYPEN: { typ: KriteriumTyp; label: string }[] = [
	{ typ: 'text', label: 'Text' },
	{ typ: 'zahl', label: 'Zahl' },
	{ typ: 'datum', label: 'Datum' },
	{ typ: 'bewertung', label: 'Bewertung (1–5 Sterne)' }
];

/** Leitet aus einem Namen einen stabilen Schlüssel ab (a–z, 0–9, _). */
export function kriteriumSchluessel(name: string, vergeben: Set<string>): string {
	const basis =
		name
			.toLowerCase()
			.replaceAll('ä', 'ae')
			.replaceAll('ö', 'oe')
			.replaceAll('ü', 'ue')
			.replaceAll('ß', 'ss')
			.normalize('NFKD')
			.replace(/[^a-z0-9]+/g, '_')
			.replace(/^_+|_+$/g, '')
			.slice(0, 30) || 'kriterium';
	let s = basis;
	for (let i = 2; vergeben.has(s); i++) s = `${basis}_${i}`;
	return s;
}

/**
 * Speichert die Kriterienliste in der übergebenen Reihenfolge. Bestehende Schlüssel bleiben
 * erhalten (damit gespeicherte Werte an den Angeboten passen), neue werden aus dem Namen erzeugt.
 */
export function kriterienSpeichern(
	liste: { schluessel?: string | null; name: string; typ: KriteriumTyp }[]
): Kriterium[] {
	const bekannt = new Set(getEinstellung('angebot.kriterien').map((k) => k.schluessel));
	const vergeben = new Set<string>();
	const ergebnis: Kriterium[] = [];
	for (const k of liste) {
		const name = k.name.trim().slice(0, 60);
		if (!name) continue;
		const schluessel =
			k.schluessel && bekannt.has(k.schluessel) && !vergeben.has(k.schluessel)
				? k.schluessel
				: kriteriumSchluessel(name, new Set([...vergeben, ...bekannt]));
		vergeben.add(schluessel);
		ergebnis.push({ schluessel, name, typ: k.typ });
	}
	setEinstellung('angebot.kriterien', ergebnis.slice(0, 20));
	return ergebnis.slice(0, 20);
}
