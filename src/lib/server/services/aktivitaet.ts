import { and, desc, eq, inArray, type SQL } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { aktivitaet, firma, projekt } from '../db/schema';

export type Quelle = 'ui' | 'ki' | 'system' | 'mail' | 'api';

export type AktivitaetEingabe = {
	typ: string;
	text: string;
	projektId?: number | null;
	firmaId?: number | null;
	projektFirmaId?: number | null;
	quelle?: Quelle;
};

export function protokolliere(eintrag: AktivitaetEingabe) {
	getDb()
		.insert(aktivitaet)
		.values({
			typ: eintrag.typ,
			text: eintrag.text,
			projektId: eintrag.projektId ?? null,
			firmaId: eintrag.firmaId ?? null,
			projektFirmaId: eintrag.projektFirmaId ?? null,
			quelle: eintrag.quelle ?? 'ui'
		})
		.run();
}

export type AktivitaetZeile = {
	id: number;
	typ: string;
	text: string;
	quelle: Quelle;
	erstelltAm: string;
	projektId: number | null;
	projektTitel: string | null;
	firmaId: number | null;
	firmaName: string | null;
	projektFirmaId: number | null;
};

export function aktivitaeten(
	filter: { projektId?: number; firmaId?: number; projektFirmaId?: number; typen?: string[] } = {},
	limit = 50
): AktivitaetZeile[] {
	const where: SQL[] = [];
	if (filter.projektId) where.push(eq(aktivitaet.projektId, filter.projektId));
	if (filter.firmaId) where.push(eq(aktivitaet.firmaId, filter.firmaId));
	if (filter.projektFirmaId) where.push(eq(aktivitaet.projektFirmaId, filter.projektFirmaId));
	if (filter.typen?.length) where.push(inArray(aktivitaet.typ, filter.typen));
	return getDb()
		.select({
			id: aktivitaet.id,
			typ: aktivitaet.typ,
			text: aktivitaet.text,
			quelle: aktivitaet.quelle,
			erstelltAm: aktivitaet.erstelltAm,
			projektId: aktivitaet.projektId,
			projektTitel: projekt.titel,
			firmaId: aktivitaet.firmaId,
			firmaName: firma.name,
			projektFirmaId: aktivitaet.projektFirmaId
		})
		.from(aktivitaet)
		.leftJoin(projekt, eq(aktivitaet.projektId, projekt.id))
		.leftJoin(firma, eq(aktivitaet.firmaId, firma.id))
		.where(where.length ? and(...where) : undefined)
		.orderBy(desc(aktivitaet.erstelltAm), desc(aktivitaet.id))
		.limit(limit)
		.all();
}
