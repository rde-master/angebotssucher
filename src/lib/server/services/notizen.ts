import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { notiz, projektFirma, firma } from '../db/schema';
import { protokolliere, type Quelle } from './aktivitaet';

export type Notiz = typeof notiz.$inferSelect;
export type NotizZiel =
	| { projektId: number }
	| { firmaId: number }
	| { projektFirmaId: number }
	| { mailId: number; projektId?: number | null; projektFirmaId?: number | null };

function kurz(text: string) {
	const t = text
		.replace(/[*_#>`~]+/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
	return t.length > 80 ? `${t.slice(0, 77)}…` : t;
}

export function notizAnlegen(ziel: NotizZiel, text: string, quelle: Quelle = 'ui'): Notiz {
	if (!text.trim()) throw new Error('Die Notiz ist leer.');
	const db = getDb();
	let projektId: number | null = null;
	let firmaId: number | null = null;
	let projektFirmaId: number | null = null;
	let mailId: number | null = null;
	if ('projektFirmaId' in ziel && ziel.projektFirmaId) projektFirmaId = ziel.projektFirmaId;
	if ('projektId' in ziel && ziel.projektId) projektId = ziel.projektId;
	if ('firmaId' in ziel) firmaId = ziel.firmaId;
	if ('mailId' in ziel) mailId = ziel.mailId;
	if (projektFirmaId) {
		const pf = db.select().from(projektFirma).where(eq(projektFirma.id, projektFirmaId)).get();
		if (!pf) throw new Error('Firma im Projekt nicht gefunden.');
		projektId = pf.projektId;
		firmaId = pf.firmaId;
	}
	const n = db
		.insert(notiz)
		.values({
			projektId: 'firmaId' in ziel ? null : projektId,
			firmaId: 'firmaId' in ziel ? firmaId : null,
			projektFirmaId,
			mailId,
			text: text.trim(),
			quelle: quelle === 'ki' ? 'ki' : quelle === 'system' ? 'system' : 'ui'
		})
		.returning()
		.get();
	const firmaName = firmaId
		? db.select({ name: firma.name }).from(firma).where(eq(firma.id, firmaId)).get()?.name
		: null;
	protokolliere({
		typ: 'notiz',
		text: `Notiz${firmaName ? ` zu ${firmaName}` : ''}: ${kurz(text)}`,
		projektId,
		firmaId,
		projektFirmaId,
		quelle
	});
	return n;
}

export function notizAktualisieren(id: number, text: string) {
	if (!text.trim()) throw new Error('Die Notiz ist leer.');
	getDb()
		.update(notiz)
		.set({ text: text.trim(), aktualisiertAm: new Date().toISOString() })
		.where(eq(notiz.id, id))
		.run();
}

export function notizLoeschen(id: number) {
	getDb().delete(notiz).where(eq(notiz.id, id)).run();
}

export function notizHolen(id: number): Notiz | null {
	return getDb().select().from(notiz).where(eq(notiz.id, id)).get() ?? null;
}

/** Notizen genau dieses Ziels (ohne Unterebenen). */
export function notizenFuer(ziel: NotizZiel): Notiz[] {
	const db = getDb();
	const where =
		'mailId' in ziel
			? eq(notiz.mailId, ziel.mailId)
			: 'projektFirmaId' in ziel
				? eq(notiz.projektFirmaId, ziel.projektFirmaId)
				: 'firmaId' in ziel
					? and(eq(notiz.firmaId, ziel.firmaId))
					: and(eq(notiz.projektId, ziel.projektId));
	const alle = db.select().from(notiz).where(where).orderBy(desc(notiz.erstelltAm)).all();
	if ('projektId' in ziel && !('mailId' in ziel)) {
		return alle.filter((n) => n.projektFirmaId === null && n.mailId === null);
	}
	if ('projektFirmaId' in ziel && !('mailId' in ziel)) return alle.filter((n) => n.mailId === null);
	return alle;
}
