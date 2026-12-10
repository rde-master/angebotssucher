import { and, desc, eq, lt, sql } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { fehlerprotokoll } from '../db/schema';
import { log } from '../log';

export type Bereich =
	'imap' | 'smtp' | 'pushover' | 'versand' | 'abruf' | 'mail' | 'system' | 'api' | 'mcp' | 'backup';

export const BEREICHE: { wert: Bereich; label: string }[] = [
	{ wert: 'imap', label: 'Postfach (IMAP)' },
	{ wert: 'smtp', label: 'Versand (SMTP)' },
	{ wert: 'versand', label: 'Warteschlange' },
	{ wert: 'abruf', label: 'Mailabruf' },
	{ wert: 'mail', label: 'Mailverarbeitung' },
	{ wert: 'pushover', label: 'Pushover' },
	{ wert: 'api', label: 'API' },
	{ wert: 'mcp', label: 'MCP' },
	{ wert: 'backup', label: 'Backup' },
	{ wert: 'system', label: 'System' }
];

/** Entfernt Passwörter, Tokens und Zugangsdaten aus Texten für das Protokoll. */
export function schwaerzen(text: string): string {
	return text
		.replace(
			/((?:pass(?:wor[dt])?|token|secret|authorization|auth|user|benutzer)["']?\s*[:=]\s*["']?)[^\s"',}]+/gi,
			'$1***'
		)
		.replace(/(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi, '$1***')
		.replace(/(AUTH\s+(?:PLAIN|LOGIN)\s+)\S+/gi, '$1***');
}

function detailsAus(fehler: unknown): string | null {
	if (fehler === undefined || fehler === null) return null;
	if (fehler instanceof Error) {
		const extra = fehler as Error & { code?: string; response?: string; responseText?: string };
		const teile = [
			fehler.message,
			extra.code ? `Code: ${extra.code}` : '',
			extra.response ? `Antwort: ${extra.response}` : '',
			extra.responseText ? `Antwort: ${extra.responseText}` : ''
		].filter(Boolean);
		return schwaerzen(teile.join('\n'));
	}
	return schwaerzen(typeof fehler === 'string' ? fehler : JSON.stringify(fehler));
}

export function protokolliereFehler(
	bereich: Bereich,
	meldung: string,
	fehler?: unknown,
	stufe: 'fehler' | 'warnung' = 'fehler'
) {
	const details = detailsAus(fehler);
	(stufe === 'fehler' ? log.error : log.warn)(bereich, meldung, details ?? undefined);
	try {
		getDb()
			.insert(fehlerprotokoll)
			.values({ bereich, meldung: schwaerzen(meldung), details, stufe })
			.run();
	} catch (error) {
		log.error('protokoll', 'Eintrag konnte nicht gespeichert werden', error);
	}
}

export function protokollEintraege(
	filter: { bereich?: string | null; stufe?: string | null } = {},
	limit = 300
) {
	const where = [];
	if (filter.bereich) where.push(eq(fehlerprotokoll.bereich, filter.bereich));
	if (filter.stufe === 'fehler' || filter.stufe === 'warnung')
		where.push(eq(fehlerprotokoll.stufe, filter.stufe));
	return getDb()
		.select()
		.from(fehlerprotokoll)
		.where(where.length ? and(...where) : undefined)
		.orderBy(desc(fehlerprotokoll.zeit), desc(fehlerprotokoll.id))
		.limit(limit)
		.all();
}

export function protokollAnzahlSeit(seit: string): number {
	return (
		getDb()
			.select({ n: sql<number>`count(*)` })
			.from(fehlerprotokoll)
			.where(and(eq(fehlerprotokoll.stufe, 'fehler'), sql`${fehlerprotokoll.zeit} >= ${seit}`))
			.get()?.n ?? 0
	);
}

/** Löscht Einträge, die älter als `tage` sind. */
export function protokollAufraeumen(tage = 90, jetzt = new Date()) {
	const grenze = new Date(jetzt.getTime() - tage * 86_400_000).toISOString();
	getDb().delete(fehlerprotokoll).where(lt(fehlerprotokoll.zeit, grenze)).run();
}

export function protokollLeeren() {
	getDb().delete(fehlerprotokoll).run();
}
