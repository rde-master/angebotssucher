/**
 * REST-API /api/v1: eine Routentabelle für Ausführung und OpenAPI-Beschreibung.
 */
import { z } from 'zod';
import { log } from '../log';
import { bearerToken, tokenPruefen, type ApiToken, type TokenTyp } from '../services/tokens';
import {
	angeboteVergleichen,
	erinnerungenLesen,
	firmaDetails,
	firmenSuchen,
	gewerke,
	mailverlaufLesen,
	NichtGefunden,
	projekteAuflisten,
	projektFirmaDetails,
	projektStatus,
	termineLesen,
	volltextSuche,
	vorlageLesen,
	vorlagenAuflisten,
	widgetDaten
} from './lesen';
import {
	Eingabefehler,
	firmaAendern,
	firmaAendernSchema,
	firmaAnlegen,
	firmaAnlegenSchema,
	kontaktAendern,
	kontaktAendernSchema,
	kontaktHinzufuegen,
	kontaktSchema,
	vorlageAendern,
	vorlageAendernSchema,
	vorlageErstellen,
	vorlageSchema
} from './schreiben';
import { VORLAGEN_TYPEN } from '../db/schema';

type Methode = 'GET' | 'POST' | 'PATCH';

type Kontext = {
	params: Record<string, number>;
	query: Record<string, unknown>;
	body: unknown;
	token: ApiToken | null;
	url: URL;
};

export type Route = {
	methode: Methode;
	pfad: string;
	tag: string;
	zusammenfassung: string;
	beschreibung?: string;
	/** Erlaubte Token-Typen; leer = öffentlich */
	typen: TokenTyp[];
	query?: z.ZodObject;
	body?: z.ZodObject;
	handler: (k: Kontext) => unknown;
};

const ganzzahl = z.coerce.number().int();
const bool = z
	.enum(['true', 'false', '1', '0'])
	.transform((v) => v === 'true' || v === '1')
	.optional();

const API: TokenTyp[] = ['api'];

/** Antwort mit eigenem Statuscode */
const mitStatus = (status: number, daten: unknown) => ({ __status: status, daten });

export const ROUTEN: Route[] = [
	{
		methode: 'GET',
		pfad: '/widget',
		tag: 'Widget',
		zusammenfassung: 'Daten für das iPhone-Widget',
		beschreibung:
			'Offene Antworten (angefragt, noch keine Antwort), Mails im Eingang, offene Rückfragen und die nächsten Termine. Erlaubt für Widget- und API-Tokens.',
		typen: ['widget', 'api'],
		handler: () => widgetDaten()
	},
	{
		methode: 'GET',
		pfad: '/projekte',
		tag: 'Projekte',
		zusammenfassung: 'Projekte auflisten',
		typen: API,
		query: z.object({
			status: z.enum(['aktiv', 'abgeschlossen', 'archiviert', 'alle']).optional()
		}),
		handler: ({ query }) => projekteAuflisten((query.status as 'aktiv' | undefined) ?? 'aktiv')
	},
	{
		methode: 'GET',
		pfad: '/projekte/{id}',
		tag: 'Projekte',
		zusammenfassung: 'Projekt mit Firmen, Status, aktuellen Angeboten, Aufgaben und Notizen',
		typen: API,
		handler: ({ params }) => projektStatus(params.id)
	},
	{
		methode: 'GET',
		pfad: '/projekte/{id}/vergleich',
		tag: 'Projekte',
		zusammenfassung: 'Preisvergleich je Gewerk (Brutto, aktuelles Angebot, Budget)',
		typen: API,
		handler: ({ params }) => angeboteVergleichen(params.id)
	},
	{
		methode: 'GET',
		pfad: '/projekte/{id}/erinnerungen',
		tag: 'Projekte',
		zusammenfassung: 'Offene Punkte eines Projekts (ohne Antwort, Erinnerungen, Ablauf …)',
		typen: API,
		handler: ({ params }) => erinnerungenLesen(params.id)
	},
	{
		methode: 'GET',
		pfad: '/projekt-firmen/{id}',
		tag: 'Projekte',
		zusammenfassung: 'Firma im Projekt: Status, alle Angebote mit Kriterien, Termine, Notizen',
		typen: API,
		handler: ({ params }) => projektFirmaDetails(params.id)
	},
	{
		methode: 'GET',
		pfad: '/projekt-firmen/{id}/mails',
		tag: 'Projekte',
		zusammenfassung: 'Mailverlauf einer Firma im Projekt als Text',
		typen: API,
		query: z.object({ limit: ganzzahl.min(1).max(100).optional() }),
		handler: ({ params, query }) => mailverlaufLesen(params.id, (query.limit as number) ?? 20)
	},
	{
		methode: 'GET',
		pfad: '/erinnerungen',
		tag: 'Übersicht',
		zusammenfassung: 'Offene Punkte über alle aktiven Projekte',
		typen: API,
		handler: () => erinnerungenLesen()
	},
	{
		methode: 'GET',
		pfad: '/termine',
		tag: 'Übersicht',
		zusammenfassung: 'Anstehende Termine',
		typen: API,
		query: z.object({
			projektId: ganzzahl.optional(),
			bis: z
				.string()
				.regex(/^\d{4}-\d{2}-\d{2}/)
				.optional()
				.describe('Enddatum (YYYY-MM-DD)'),
			limit: ganzzahl.min(1).max(100).optional()
		}),
		handler: ({ query }) =>
			termineLesen({
				projektId: query.projektId as number | undefined,
				bis: query.bis ? `${(query.bis as string).slice(0, 10)}T23:59` : undefined,
				limit: query.limit as number | undefined
			})
	},
	{
		methode: 'GET',
		pfad: '/suche',
		tag: 'Übersicht',
		zusammenfassung: 'Volltextsuche über Firmen, Kontakte, Projekte, Mails, Notizen und Dateien',
		typen: API,
		query: z.object({
			q: z.string().min(1).max(200),
			limit: ganzzahl.min(1).max(100).optional()
		}),
		handler: ({ query }) => volltextSuche(query.q as string, (query.limit as number) ?? 30)
	},
	{
		methode: 'GET',
		pfad: '/firmen',
		tag: 'Firmen',
		zusammenfassung: 'Firmen suchen',
		typen: API,
		query: z.object({
			suche: z.string().max(200).optional().describe('Name, Domain oder Kontakt'),
			gewerk: z.string().max(100).optional().describe('Name des Gewerks'),
			domain: z.string().max(200).optional(),
			minBewertung: ganzzahl.min(1).max(5).optional(),
			favorit: bool,
			limit: ganzzahl.min(1).max(200).optional()
		}),
		handler: ({ query }) =>
			firmenSuchen(
				{
					suche: query.suche as string | undefined,
					gewerk: query.gewerk as string | undefined,
					domain: query.domain as string | undefined,
					minBewertung: query.minBewertung as number | undefined,
					favorit: query.favorit as boolean | undefined
				},
				(query.limit as number) ?? 50
			)
	},
	{
		methode: 'POST',
		pfad: '/firmen',
		tag: 'Firmen',
		zusammenfassung: 'Firma anlegen (mit Duplikatprüfung)',
		beschreibung:
			'Findet die Prüfung ähnliche Firmen (Name/Domain), wird nichts angelegt und 409 mit den Kandidaten geliefert. Mit „trotzDuplikat: true“ wird trotzdem angelegt.',
		typen: API,
		body: firmaAnlegenSchema,
		handler: ({ body }) => {
			const r = firmaAnlegen(body as z.infer<typeof firmaAnlegenSchema>, 'api');
			return mitStatus(r.angelegt ? 201 : 409, r);
		}
	},
	{
		methode: 'GET',
		pfad: '/firmen/{id}',
		tag: 'Firmen',
		zusammenfassung: 'Firma mit Kontakten, Projekten und Notizen',
		typen: API,
		handler: ({ params }) => firmaDetails(params.id)
	},
	{
		methode: 'PATCH',
		pfad: '/firmen/{id}',
		tag: 'Firmen',
		zusammenfassung: 'Firma ändern (nur übergebene Felder)',
		typen: API,
		body: firmaAendernSchema,
		handler: ({ params, body }) =>
			firmaAendern(params.id, body as z.infer<typeof firmaAendernSchema>, 'api')
	},
	{
		methode: 'POST',
		pfad: '/firmen/{id}/kontakte',
		tag: 'Firmen',
		zusammenfassung: 'Kontakt hinzufügen',
		typen: API,
		body: kontaktSchema,
		handler: ({ params, body }) =>
			mitStatus(201, kontaktHinzufuegen(params.id, body as z.infer<typeof kontaktSchema>, 'api'))
	},
	{
		methode: 'PATCH',
		pfad: '/firmen/{id}/kontakte/{kontaktId}',
		tag: 'Firmen',
		zusammenfassung: 'Kontakt ändern (nur übergebene Felder)',
		typen: API,
		body: kontaktAendernSchema,
		handler: ({ params, body }) =>
			kontaktAendern(
				params.id,
				params.kontaktId,
				body as z.infer<typeof kontaktAendernSchema>,
				'api'
			)
	},
	{
		methode: 'GET',
		pfad: '/gewerke',
		tag: 'Firmen',
		zusammenfassung: 'Gewerke auflisten',
		typen: API,
		handler: () => gewerke()
	},
	{
		methode: 'GET',
		pfad: '/vorlagen',
		tag: 'Vorlagen',
		zusammenfassung: 'Vorlagen auflisten',
		typen: API,
		query: z.object({ typ: z.enum(VORLAGEN_TYPEN).optional() }),
		handler: ({ query }) =>
			vorlagenAuflisten(query.typ as (typeof VORLAGEN_TYPEN)[number] | undefined)
	},
	{
		methode: 'POST',
		pfad: '/vorlagen',
		tag: 'Vorlagen',
		zusammenfassung: 'Vorlage anlegen (mit Platzhalter-Prüfung)',
		typen: API,
		body: vorlageSchema,
		handler: ({ body }) =>
			mitStatus(201, vorlageErstellen(body as z.infer<typeof vorlageSchema>, 'api'))
	},
	{
		methode: 'GET',
		pfad: '/vorlagen/{id}',
		tag: 'Vorlagen',
		zusammenfassung: 'Vorlage lesen',
		typen: API,
		handler: ({ params }) => vorlageLesen(params.id)
	},
	{
		methode: 'PATCH',
		pfad: '/vorlagen/{id}',
		tag: 'Vorlagen',
		zusammenfassung: 'Vorlage ändern (nur übergebene Felder)',
		typen: API,
		body: vorlageAendernSchema,
		handler: ({ params, body }) =>
			vorlageAendern(params.id, body as z.infer<typeof vorlageAendernSchema>, 'api')
	}
];

// ---------------------------------------------------------------------------
// Ausführung
// ---------------------------------------------------------------------------

const MUSTER = ROUTEN.map((r) => {
	const namen: string[] = [];
	const re = new RegExp(
		'^' +
			r.pfad.replace(/\{(\w+)\}/g, (_, n: string) => {
				namen.push(n);
				return '(\\d{1,12})';
			}) +
			'/?$'
	);
	return { route: r, re, namen };
});

function json(daten: unknown, status = 200, headers: Record<string, string> = {}) {
	return new Response(JSON.stringify(daten), {
		status,
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'no-store',
			...headers
		}
	});
}

export const fehler = (status: number, meldung: string, extra: Record<string, unknown> = {}) =>
	json({ fehler: meldung, ...extra }, status);

function zodFehler(e: z.ZodError) {
	return e.issues.map((i) => ({ feld: i.path.join('.') || null, meldung: i.message }));
}

/** Führt eine API-Anfrage aus. `pfad` ist relativ zu /api/v1. */
export async function apiAnfrage(request: Request, url: URL, pfad: string): Promise<Response> {
	const methode = request.method.toUpperCase();
	const kandidaten = MUSTER.map((m) => ({ ...m, treffer: m.re.exec(pfad) })).filter(
		(m) => m.treffer
	);
	if (kandidaten.length === 0) return fehler(404, 'Unbekannter Endpunkt.');
	const passend = kandidaten.find((m) => m.route.methode === methode);
	if (!passend) {
		const antwort = fehler(405, 'Methode nicht erlaubt.');
		antwort.headers.set('allow', kandidaten.map((k) => k.route.methode).join(', '));
		return antwort;
	}
	const { route, namen, treffer } = passend;

	let token: ApiToken | null = null;
	if (route.typen.length) {
		token = tokenPruefen(bearerToken(request), route.typen);
		if (!token) {
			return json({ fehler: 'Nicht angemeldet: gültiger Bearer-Token erforderlich.' }, 401, {
				'www-authenticate': 'Bearer'
			});
		}
	}

	const params = Object.fromEntries(namen.map((n, i) => [n, Number(treffer![i + 1])]));

	let query: Record<string, unknown> = {};
	if (route.query) {
		const roh = Object.fromEntries(url.searchParams.entries());
		const p = route.query.safeParse(roh);
		if (!p.success) return fehler(400, 'Ungültige Parameter.', { details: zodFehler(p.error) });
		query = p.data;
	}

	let body: unknown = undefined;
	if (route.body) {
		if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
			return fehler(415, 'Bitte JSON senden (Content-Type: application/json).');
		}
		let roh: unknown;
		try {
			roh = await request.json();
		} catch {
			return fehler(400, 'Ungültiges JSON.');
		}
		const p = route.body.safeParse(roh);
		if (!p.success) return fehler(400, 'Ungültige Eingabe.', { details: zodFehler(p.error) });
		body = p.data;
	}

	try {
		const r = route.handler({ params, query, body, token, url });
		if (r && typeof r === 'object' && '__status' in r) {
			const { __status, daten } = r as { __status: number; daten: unknown };
			return json(daten, __status);
		}
		return json(r);
	} catch (e) {
		if (e instanceof NichtGefunden) return fehler(404, e.message);
		if (e instanceof Eingabefehler) return fehler(400, e.message);
		log.error('api', `${methode} ${pfad} fehlgeschlagen`, e);
		return fehler(500, 'Interner Fehler.');
	}
}
