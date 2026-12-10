import { and, asc, desc, eq, inArray, ne, or, sql } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { dateiLesen } from './dateien';
import { datei, firma, mail, mailAnhang, notiz, projekt, projektFirma } from '../db/schema';

export type Mail = typeof mail.$inferSelect;
export type MailAnhangZeile = {
	mailId: number;
	id: string;
	name: string;
	mime: string;
	groesse: number;
	inline: boolean;
	contentId: string | null;
};

function anhaengeFuer(ids: number[]): MailAnhangZeile[] {
	if (ids.length === 0) return [];
	return getDb()
		.select({
			mailId: mailAnhang.mailId,
			id: datei.id,
			name: datei.name,
			mime: datei.mime,
			groesse: datei.groesse,
			inline: mailAnhang.inline,
			contentId: mailAnhang.contentId
		})
		.from(mailAnhang)
		.innerJoin(datei, eq(datei.id, mailAnhang.dateiId))
		.where(inArray(mailAnhang.mailId, ids))
		.orderBy(asc(datei.name))
		.all();
}

const MAX_EINGEBETTET = 3 * 1024 * 1024;

/**
 * Ersetzt `cid:`-Verweise auf eingebettete Bilder durch data:-URIs. Die Mail wird in einem
 * Sandbox-iframe ohne Zugriff auf die Sitzung angezeigt, App-URLs würden dort nicht laden.
 */
export function mitEingebettetenBildern(html: string, anhaenge: MailAnhangZeile[]): string {
	let ergebnis = html;
	for (const a of anhaenge) {
		if (!a.contentId || !a.mime.startsWith('image/') || a.groesse > MAX_EINGEBETTET) continue;
		const cid = a.contentId.replace(/^<|>$/g, '');
		if (!ergebnis.includes(`cid:${cid}`)) continue;
		const daten = dateiLesen(a.id).toString('base64');
		ergebnis = ergebnis.replaceAll(`cid:${cid}`, `data:${a.mime};base64,${daten}`);
	}
	return ergebnis;
}

export type VerlaufsMail = Mail & { anhaenge: MailAnhangZeile[]; notizen: number };

/** Chronologischer Mailverlauf einer Firma im Projekt (gesendet und empfangen). */
export function mailVerlauf(projektFirmaId: number): VerlaufsMail[] {
	const db = getDb();
	const mails = db
		.select()
		.from(mail)
		.where(
			and(
				eq(mail.projektFirmaId, projektFirmaId),
				or(eq(mail.richtung, 'aus'), ne(mail.zuordnung, 'ignoriert'))
			)
		)
		.orderBy(asc(mail.datum), asc(mail.id))
		.all();
	const anhaenge = anhaengeFuer(mails.map((m) => m.id));
	const notizen = new Map(
		mails.length
			? db
					.select({ mailId: notiz.mailId, n: sql<number>`count(*)` })
					.from(notiz)
					.where(
						inArray(
							notiz.mailId,
							mails.map((m) => m.id)
						)
					)
					.groupBy(notiz.mailId)
					.all()
					.map((r) => [r.mailId, r.n])
			: []
	);
	return mails.map((m) => ({
		...m,
		anhaenge: anhaenge.filter((a) => a.mailId === m.id),
		notizen: notizen.get(m.id) ?? 0
	}));
}

export type MailDetail = Mail & {
	anhaenge: MailAnhangZeile[];
	firmaName: string | null;
	projektTitel: string | null;
	projektStatus: string | null;
};

export function mailHolen(id: number): MailDetail | null {
	const zeile = getDb()
		.select({
			m: mail,
			firmaName: firma.name,
			projektTitel: projekt.titel,
			projektStatus: projekt.status
		})
		.from(mail)
		.leftJoin(firma, eq(firma.id, mail.firmaId))
		.leftJoin(projekt, eq(projekt.id, mail.projektId))
		.where(eq(mail.id, id))
		.get();
	if (!zeile) return null;
	return {
		...zeile.m,
		anhaenge: anhaengeFuer([id]),
		firmaName: zeile.firmaName,
		projektTitel: zeile.projektTitel,
		projektStatus: zeile.projektStatus
	};
}

export function mailGelesen(id: number, gelesen = true) {
	getDb().update(mail).set({ gelesen }).where(eq(mail.id, id)).run();
}

/** Ungelesene, zugeordnete Mails je Firma im Projekt (für das Dashboard). */
export function ungeleseneJeFirma(projektId: number): Map<number, number> {
	const zeilen = getDb()
		.select({ pf: mail.projektFirmaId, n: sql<number>`count(*)` })
		.from(mail)
		.where(
			and(
				eq(mail.projektId, projektId),
				eq(mail.richtung, 'ein'),
				eq(mail.gelesen, false),
				inArray(mail.zuordnung, ['automatisch', 'manuell'])
			)
		)
		.groupBy(mail.projektFirmaId)
		.all();
	return new Map(zeilen.filter((z) => z.pf !== null).map((z) => [z.pf!, z.n]));
}

export function anzahlEingang(): number {
	return (
		getDb()
			.select({ n: sql<number>`count(*)` })
			.from(mail)
			.where(and(eq(mail.richtung, 'ein'), eq(mail.zuordnung, 'offen')))
			.get()?.n ?? 0
	);
}

/** Ziele für die manuelle Zuordnung: Firmen in aktiven Projekten. */
export function zuordnungsZiele() {
	return getDb()
		.select({
			id: projektFirma.id,
			firmaId: projektFirma.firmaId,
			firmaName: firma.name,
			projektId: projekt.id,
			projektTitel: projekt.titel
		})
		.from(projektFirma)
		.innerJoin(projekt, eq(projekt.id, projektFirma.projektId))
		.innerJoin(firma, eq(firma.id, projektFirma.firmaId))
		.where(eq(projekt.status, 'aktiv'))
		.orderBy(desc(projekt.erstelltAm), asc(firma.name))
		.all();
}
