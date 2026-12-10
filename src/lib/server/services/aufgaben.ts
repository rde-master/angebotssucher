import { and, asc, eq, lte, sql } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { aufgabe, projekt } from '../db/schema';
import { protokolliere, type Quelle } from './aktivitaet';

export type Aufgabe = typeof aufgabe.$inferSelect;

export function aufgabenDesProjekts(projektId: number): Aufgabe[] {
	return getDb()
		.select()
		.from(aufgabe)
		.where(eq(aufgabe.projektId, projektId))
		.orderBy(
			asc(aufgabe.erledigt),
			sql`case when ${aufgabe.faelligAm} is null then 1 else 0 end`,
			asc(aufgabe.faelligAm),
			asc(aufgabe.id)
		)
		.all();
}

export function aufgabeAnlegen(
	projektId: number,
	text: string,
	faelligAm: string | null,
	quelle: Quelle = 'ui'
): Aufgabe {
	if (!text.trim()) throw new Error('Die Aufgabe ist leer.');
	const a = getDb()
		.insert(aufgabe)
		.values({ projektId, text: text.trim(), faelligAm })
		.returning()
		.get();
	protokolliere({ typ: 'aufgabe', text: `Aufgabe angelegt: ${a.text}`, projektId, quelle });
	return a;
}

export function aufgabeAktualisieren(id: number, text: string, faelligAm: string | null) {
	if (!text.trim()) throw new Error('Die Aufgabe ist leer.');
	getDb().update(aufgabe).set({ text: text.trim(), faelligAm }).where(eq(aufgabe.id, id)).run();
}

export function aufgabeErledigt(id: number, erledigt: boolean) {
	const db = getDb();
	const a = db.select().from(aufgabe).where(eq(aufgabe.id, id)).get();
	if (!a || a.erledigt === erledigt) return;
	db.update(aufgabe)
		.set({ erledigt, erledigtAm: erledigt ? new Date().toISOString() : null })
		.where(eq(aufgabe.id, id))
		.run();
	if (erledigt) {
		protokolliere({ typ: 'aufgabe', text: `Aufgabe erledigt: ${a.text}`, projektId: a.projektId });
	}
}

export function aufgabeLoeschen(id: number) {
	getDb().delete(aufgabe).where(eq(aufgabe.id, id)).run();
}

/** Offene Aufgaben, die bis zum Stichtag fällig sind (für Startseite, Kalender, Pushover). */
export function faelligeAufgaben(bis: string) {
	return getDb()
		.select({
			id: aufgabe.id,
			text: aufgabe.text,
			faelligAm: aufgabe.faelligAm,
			projektId: aufgabe.projektId,
			projektTitel: projekt.titel
		})
		.from(aufgabe)
		.innerJoin(projekt, eq(aufgabe.projektId, projekt.id))
		.where(
			and(eq(aufgabe.erledigt, false), lte(aufgabe.faelligAm, bis), eq(projekt.status, 'aktiv'))
		)
		.orderBy(asc(aufgabe.faelligAm))
		.all();
}

/** Alle offenen Aufgaben mit Fälligkeitsdatum (für den Kalender-Feed). */
export function aufgabenMitDatum() {
	return getDb()
		.select({
			id: aufgabe.id,
			text: aufgabe.text,
			faelligAm: aufgabe.faelligAm,
			projektId: aufgabe.projektId,
			projektTitel: projekt.titel
		})
		.from(aufgabe)
		.innerJoin(projekt, eq(aufgabe.projektId, projekt.id))
		.where(and(eq(aufgabe.erledigt, false), sql`${aufgabe.faelligAm} is not null`))
		.all();
}
