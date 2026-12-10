import { desc, eq } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { entwurf, projekt } from '../db/schema';

export type Entwurf = typeof entwurf.$inferSelect;
export type EntwurfEingabe = Omit<Entwurf, 'id' | 'erstelltAm' | 'aktualisiertAm'>;

export function entwurfSpeichern(e: EntwurfEingabe, id?: number | null): number {
	const db = getDb();
	if (id) {
		const r = db
			.update(entwurf)
			.set({ ...e, aktualisiertAm: new Date().toISOString() })
			.where(eq(entwurf.id, id))
			.returning({ id: entwurf.id })
			.get();
		if (r) return r.id;
	}
	return db.insert(entwurf).values(e).returning({ id: entwurf.id }).get().id;
}

export function entwurfHolen(id: number): Entwurf | null {
	return getDb().select().from(entwurf).where(eq(entwurf.id, id)).get() ?? null;
}

export function entwurfLoeschen(id: number) {
	getDb().delete(entwurf).where(eq(entwurf.id, id)).run();
}

export function entwuerfe(projektId?: number) {
	return getDb()
		.select({
			id: entwurf.id,
			art: entwurf.art,
			betreff: entwurf.betreff,
			projektId: entwurf.projektId,
			projektTitel: projekt.titel,
			projektFirmaIds: entwurf.projektFirmaIds,
			antwortAufMailId: entwurf.antwortAufMailId,
			aktualisiertAm: entwurf.aktualisiertAm
		})
		.from(entwurf)
		.leftJoin(projekt, eq(entwurf.projektId, projekt.id))
		.where(projektId ? eq(entwurf.projektId, projektId) : undefined)
		.orderBy(desc(entwurf.aktualisiertAm))
		.all();
}
