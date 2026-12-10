import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm';
import { datumZeit } from '#lib/format.js';
import { getDb } from '../db/instance';
import { termin } from '../db/schema';
import { protokolliere, type Quelle } from './aktivitaet';
import {
	aktiveProjektFirmen,
	projektFirmaHolen,
	projektFirmen,
	type ProjektFirmaZeile
} from './projekte';

export type Termin = typeof termin.$inferSelect;
export type TerminArt = Termin['art'];
export type TerminEingabe = {
	art: TerminArt;
	beginn: string;
	dauerMinuten?: number | null;
	ort?: string | null;
	notiz?: string | null;
};

export const TERMIN_ARTEN: { wert: TerminArt; label: string }[] = [
	{ wert: 'besichtigung', label: 'Besichtigung' },
	{ wert: 'telefonat', label: 'Telefonat' },
	{ wert: 'vor_ort', label: 'Vor-Ort-Termin' },
	{ wert: 'sonstiges', label: 'Sonstiges' }
];

export function terminArtLabel(art: TerminArt): string {
	return TERMIN_ARTEN.find((a) => a.wert === art)?.label ?? art;
}

function pruefe(e: TerminEingabe) {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.beginn)) {
		throw new Error('Bitte Datum und Uhrzeit angeben.');
	}
}

export function termineDerFirma(projektFirmaId: number): Termin[] {
	return getDb()
		.select()
		.from(termin)
		.where(eq(termin.projektFirmaId, projektFirmaId))
		.orderBy(asc(termin.beginn))
		.all();
}

export function terminHolen(id: number): Termin | null {
	return getDb().select().from(termin).where(eq(termin.id, id)).get() ?? null;
}

export function terminAnlegen(projektFirmaId: number, e: TerminEingabe, quelle: Quelle = 'ui') {
	pruefe(e);
	const pf = projektFirmaHolen(projektFirmaId);
	if (!pf) throw new Error('Firma im Projekt nicht gefunden.');
	const t = getDb()
		.insert(termin)
		.values({
			projektFirmaId,
			art: e.art,
			beginn: e.beginn,
			dauerMinuten: e.dauerMinuten ?? null,
			ort: e.ort?.trim() || null,
			notiz: e.notiz?.trim() || null
		})
		.returning()
		.get();
	protokolliere({
		typ: 'termin',
		text: `${terminArtLabel(t.art)} mit ${pf.firmaName} am ${datumZeit(t.beginn)}`,
		projektId: pf.projektId,
		firmaId: pf.firmaId,
		projektFirmaId,
		quelle
	});
	return t;
}

export function terminAktualisieren(id: number, e: TerminEingabe) {
	pruefe(e);
	getDb()
		.update(termin)
		.set({
			art: e.art,
			beginn: e.beginn,
			dauerMinuten: e.dauerMinuten ?? null,
			ort: e.ort?.trim() || null,
			notiz: e.notiz?.trim() || null
		})
		.where(eq(termin.id, id))
		.run();
}

export function terminLoeschen(id: number) {
	getDb().delete(termin).where(eq(termin.id, id)).run();
}

export type TerminZeile = Termin & { pf: ProjektFirmaZeile };

/** Termine von `ab` (lokal, `YYYY-MM-DDTHH:mm`) an, optional nur eines Projekts. */
export function anstehendeTermine(
	optionen: { projektId?: number; ab?: string; bis?: string; limit?: number } = {}
): TerminZeile[] {
	const pfs = optionen.projektId ? projektFirmen(optionen.projektId) : aktiveProjektFirmen();
	if (pfs.length === 0) return [];
	const zeilen = getDb()
		.select()
		.from(termin)
		.where(
			and(
				inArray(
					termin.projektFirmaId,
					pfs.map((f) => f.id)
				),
				optionen.ab ? gte(termin.beginn, optionen.ab) : undefined,
				optionen.bis ? lte(termin.beginn, optionen.bis) : undefined
			)
		)
		.orderBy(asc(termin.beginn))
		.limit(optionen.limit ?? 500)
		.all();
	return zeilen.map((t) => ({ ...t, pf: pfs.find((f) => f.id === t.projektFirmaId)! }));
}
