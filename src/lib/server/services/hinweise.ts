import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { heute, plusTage } from '#lib/format.js';
import { getDb } from '../db/instance';
import { angebot, mail, projekt } from '../db/schema';
import { getEinstellung } from './einstellungen';
import { aktiveProjektFirmen, projektFirmen, type ProjektFirmaZeile } from './projekte';

/**
 * Hinweise für Dashboards, Pushover und Kalender: Nachfassen, fällige Erinnerungen,
 * ablaufende Angebote, offene Rückfragen, unzustellbare Mails. Nur aktive Projekte.
 */

function firmen(projektId?: number): ProjektFirmaZeile[] {
	return projektId ? projektFirmen(projektId) : aktiveProjektFirmen();
}

/** Zeitpunkt der letzten gesendeten Anfrage/Nachfassmail je Firma im Projekt. */
function letzterVersand(pfIds: number[]): Map<number, string> {
	if (pfIds.length === 0) return new Map();
	const zeilen = getDb()
		.select({ pf: mail.projektFirmaId, datum: sql<string>`max(${mail.datum})` })
		.from(mail)
		.where(
			and(
				inArray(mail.projektFirmaId, pfIds),
				eq(mail.richtung, 'aus'),
				eq(mail.versandStatus, 'gesendet'),
				inArray(mail.art, ['anfrage', 'nachfassen'])
			)
		)
		.groupBy(mail.projektFirmaId)
		.all();
	return new Map(zeilen.map((z) => [z.pf!, z.datum]));
}

export type NachfassHinweis = ProjektFirmaZeile & { letzterVersand: string; tage: number };

/** Firmen, die X Tage nach dem (letzten) Versand nicht geantwortet haben. */
export function nachfassenFaellig(projektId?: number, jetzt = new Date()): NachfassHinweis[] {
	const tage = getEinstellung('erinnerung.nachfassenTage');
	const grenze = new Date(jetzt.getTime() - tage * 86_400_000).toISOString();
	const kandidaten = firmen(projektId).filter((f) => !f.statusAbgeschlossen && !f.unzustellbar);
	const versand = letzterVersand(kandidaten.map((f) => f.id));
	return kandidaten
		.map((f) => ({ f, v: versand.get(f.id) }))
		.filter(({ f, v }) => v && v <= grenze && (!f.letzteAntwortAm || f.letzteAntwortAm < v))
		.map(({ f, v }) => ({
			...f,
			letzterVersand: v!,
			tage: Math.floor((jetzt.getTime() - new Date(v!).getTime()) / 86_400_000)
		}));
}

/** Fällige Erinnerungen (Erinnerungsdatum heute oder früher). */
export function erinnerungenFaellig(projektId?: number, bis = heute()) {
	return firmen(projektId).filter(
		(f) => f.erinnerungAm && f.erinnerungAm <= bis && !f.statusAbgeschlossen
	);
}

/** Erinnerungen in der Zukunft (für Projekt-Dashboard und Kalender). */
export function erinnerungenAlle(projektId?: number) {
	return firmen(projektId).filter((f) => f.erinnerungAm && !f.statusAbgeschlossen);
}

export function offeneRueckfragen(projektId?: number) {
	return firmen(projektId).filter((f) => f.rueckfrageOffen);
}

export function unzustellbare(projektId?: number) {
	return firmen(projektId).filter((f) => f.unzustellbar);
}

export type AblaufHinweis = {
	angebotId: number;
	bezeichnung: string;
	bruttoCent: number;
	gueltigBis: string;
	pf: ProjektFirmaZeile;
};

/** Aktuelle Angebote, deren „gültig bis“ in den nächsten Tagen liegt (oder schon vorbei ist). */
export function ablaufendeAngebote(
	projektId?: number,
	tage = getEinstellung('erinnerung.angebotAblaufTage'),
	ab = heute()
): AblaufHinweis[] {
	return angeboteMitDatum(projektId).filter(
		(a) => a.gueltigBis >= plusTage(ab, -3) && a.gueltigBis <= plusTage(ab, tage)
	);
}

/** Alle aktuellen Angebote mit „gültig bis“ (für den Kalender). */
export function angeboteMitDatum(projektId?: number): AblaufHinweis[] {
	const pfs = firmen(projektId).filter(
		(f) => !f.statusAbgeschlossen || f.statusRolle === 'beauftragt'
	);
	if (pfs.length === 0) return [];
	const zeilen = getDb()
		.select()
		.from(angebot)
		.where(
			and(
				inArray(
					angebot.projektFirmaId,
					pfs.map((f) => f.id)
				),
				eq(angebot.aktuell, true),
				isNotNull(angebot.gueltigBis)
			)
		)
		.all();
	return zeilen
		.map((a) => ({
			angebotId: a.id,
			bezeichnung: a.bezeichnung,
			bruttoCent: a.bruttoCent,
			gueltigBis: a.gueltigBis!,
			pf: pfs.find((f) => f.id === a.projektFirmaId)!
		}))
		.sort((a, b) => a.gueltigBis.localeCompare(b.gueltigBis));
}

/** Antwortfristen aktiver Projekte. */
export function antwortfristen(projektId?: number) {
	return getDb()
		.select({ id: projekt.id, titel: projekt.titel, antwortfrist: projekt.antwortfrist })
		.from(projekt)
		.where(
			and(
				eq(projekt.status, 'aktiv'),
				isNotNull(projekt.antwortfrist),
				projektId ? eq(projekt.id, projektId) : undefined
			)
		)
		.all() as { id: number; titel: string; antwortfrist: string }[];
}
