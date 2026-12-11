import { and, desc, eq, isNull } from 'drizzle-orm';
import { randomToken, sha256 } from '../crypto';
import { getDb } from '../db/instance';
import { apiToken } from '../db/schema';
import { log } from '../log';

export type TokenTyp = (typeof apiToken.$inferSelect)['typ'];
export type ApiToken = Omit<typeof apiToken.$inferSelect, 'hash'>;

export const TOKEN_TYPEN: { typ: TokenTyp; label: string; beschreibung: string }[] = [
	{
		typ: 'api',
		label: 'REST-API',
		beschreibung: 'Zugriff auf /api/v1 (lesen; Firmen, Kontakte und Vorlagen anlegen/ändern)'
	},
	{
		typ: 'mcp',
		label: 'MCP (KI)',
		beschreibung: 'Zugriff für KI-Assistenten über /mcp, z. B. Claude Desktop'
	},
	{
		typ: 'widget',
		label: 'Widget',
		beschreibung: 'Nur lesender Zugriff auf /api/v1/widget für das iPhone-Widget'
	}
];

function ohneHash(z: typeof apiToken.$inferSelect): ApiToken {
	return {
		id: z.id,
		name: z.name,
		typ: z.typ,
		hinweis: z.hinweis,
		erstelltAm: z.erstelltAm,
		zuletztGenutztAm: z.zuletztGenutztAm,
		widerrufenAm: z.widerrufenAm
	};
}

const PRAEFIX: Record<TokenTyp, string> = { api: 'as_api_', mcp: 'as_mcp_', widget: 'as_wid_' };

/** Erzeugt einen Token. Der Klartext wird nur hier zurückgegeben und nirgends gespeichert. */
export function tokenErzeugen(name: string, typ: TokenTyp): { token: string; eintrag: ApiToken } {
	const n = name.trim().slice(0, 80);
	if (!n) throw new Error('Bitte einen Namen angeben.');
	const token = PRAEFIX[typ] + randomToken(32);
	const zeile = getDb()
		.insert(apiToken)
		.values({ name: n, typ, hash: sha256(token), hinweis: token.slice(-4) })
		.returning()
		.get();
	log.info('token', `Zugangs-Token „${n}“ (${typ}) erstellt`);
	return { token, eintrag: ohneHash(zeile) };
}

export function tokenListe(): ApiToken[] {
	return getDb()
		.select({
			id: apiToken.id,
			name: apiToken.name,
			typ: apiToken.typ,
			hinweis: apiToken.hinweis,
			erstelltAm: apiToken.erstelltAm,
			zuletztGenutztAm: apiToken.zuletztGenutztAm,
			widerrufenAm: apiToken.widerrufenAm
		})
		.from(apiToken)
		.orderBy(desc(apiToken.erstelltAm))
		.all();
}

export function tokenWiderrufen(id: number) {
	const t = getDb()
		.update(apiToken)
		.set({ widerrufenAm: new Date().toISOString() })
		.where(and(eq(apiToken.id, id), isNull(apiToken.widerrufenAm)))
		.returning()
		.get();
	if (t) log.info('token', `Zugangs-Token „${t.name}“ widerrufen`);
}

/** Nutzung höchstens einmal pro Minute schreiben, um die DB nicht bei jeder Anfrage zu belasten. */
const NUTZUNG_MS = 60_000;

/**
 * Prüft einen Bearer-Token für die erlaubten Typen. Der Vergleich läuft über den SHA-256 per
 * Index-Lookup; ohne Treffer gibt es keinen Hinweis, woran es lag.
 */
export function tokenPruefen(
	token: string | null | undefined,
	erlaubt: TokenTyp[]
): ApiToken | null {
	if (!token || token.length < 20 || token.length > 200) return null;
	const zeile = getDb()
		.select()
		.from(apiToken)
		.where(eq(apiToken.hash, sha256(token)))
		.get();
	if (!zeile || zeile.widerrufenAm || !erlaubt.includes(zeile.typ)) return null;
	const jetzt = new Date();
	if (
		!zeile.zuletztGenutztAm ||
		jetzt.getTime() - Date.parse(zeile.zuletztGenutztAm) > NUTZUNG_MS
	) {
		getDb()
			.update(apiToken)
			.set({ zuletztGenutztAm: jetzt.toISOString() })
			.where(eq(apiToken.id, zeile.id))
			.run();
	}
	return ohneHash(zeile);
}

/** Liest den Token aus `Authorization: Bearer …`. */
export function bearerToken(request: Request): string | null {
	const h = request.headers.get('authorization');
	const m = h?.match(/^Bearer\s+(\S+)$/i);
	return m ? m[1] : null;
}
