import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { angebot, angebotDatei, datei } from '../db/schema';
import { euro } from '#lib/format.js';
import { protokolliere, type Quelle } from './aktivitaet';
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
