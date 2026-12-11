/**
 * MCP-Server (Streamable HTTP, zustandslos) mit deutschsprachigen Tools.
 * Erlaubt: Firmen/Kontakte/Vorlagen anlegen, ändern, suchen; alles Übrige nur lesen.
 * Nicht erlaubt: Mails versenden, Status/Angebote ändern, Löschen, Einstellungen.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { z } from 'zod';
import { PLATZHALTER } from '#lib/platzhalter.js';
import { VORLAGEN_TYPEN } from '../db/schema';
import { log } from '../log';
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
	vorlagenAuflisten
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

type ToolErgebnis = { content: { type: 'text'; text: string }[]; isError?: boolean };

/** Führt ein Tool aus und liefert das Ergebnis als JSON-Text; Fehler als lesbare Meldung. */
function ausfuehren(name: string, fn: () => unknown): ToolErgebnis {
	try {
		const r = fn();
		return { content: [{ type: 'text', text: JSON.stringify(r, null, 2) }] };
	} catch (e) {
		if (e instanceof NichtGefunden || e instanceof Eingabefehler) {
			return { content: [{ type: 'text', text: e.message }], isError: true };
		}
		log.error('mcp', `Tool ${name} fehlgeschlagen`, e);
		return { content: [{ type: 'text', text: 'Interner Fehler.' }], isError: true };
	}
}

const LESEN = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;
const AENDERN = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const;

const id = (was: string) => z.number().int().positive().describe(`ID ${was}`);

/** Erzeugt einen MCP-Server mit allen Tools; Änderungen werden als „über KI“ protokolliert. */
export function erzeugeMcpServer(version: string): McpServer {
	const server = new McpServer(
		{ name: 'angebotssucher', title: 'Angebotssucher', version },
		{
			instructions:
				'Angebotssucher verwaltet Projekte (z. B. eine Dachsanierung), Firmen mit Kontakten, Anfragen per Mail und eingegangene Angebote. Firmen, Kontakte und Vorlagen dürfen angelegt und geändert werden; alles andere ist nur lesbar. Vor dem Anlegen einer Firma mit firma_suchen prüfen, ob sie schon existiert. Beträge stehen als Cent und als formatierter Text bereit.'
		}
	);

	// --- Firmen & Kontakte -------------------------------------------------
	server.registerTool(
		'firma_suchen',
		{
			title: 'Firmen suchen',
			description:
				'Sucht Firmen nach Name, Domain, Kontakt, Gewerk, Mindestbewertung oder Favorit. Ohne Filter: alle Firmen.',
			inputSchema: {
				suche: z.string().max(200).optional().describe('Suchtext (Name, Domain, Kontakt)'),
				gewerk: z.string().max(100).optional().describe('Name des Gewerks, z. B. "Dach"'),
				domain: z.string().max(200).optional(),
				minBewertung: z.number().int().min(1).max(5).optional(),
				favorit: z.boolean().optional(),
				limit: z.number().int().min(1).max(200).optional()
			},
			annotations: LESEN
		},
		(a) => ausfuehren('firma_suchen', () => firmenSuchen(a, a.limit ?? 50))
	);
	server.registerTool(
		'firma_details',
		{
			title: 'Firma anzeigen',
			description:
				'Firma mit Kontakten, Gewerken, Domains, Projekten (inkl. Status und aktuellem Angebot) und Notizen.',
			inputSchema: { firmaId: id('der Firma') },
			annotations: LESEN
		},
		(a) => ausfuehren('firma_details', () => firmaDetails(a.firmaId))
	);
	server.registerTool(
		'firma_anlegen',
		{
			title: 'Firma anlegen',
			description:
				'Legt eine Firma an. Prüft vorher Name und Domain auf mögliche Duplikate; werden welche gefunden, wird nichts angelegt und die Kandidaten werden gemeldet. Erst nach Rückfrage beim Nutzer mit trotzDuplikat=true erneut aufrufen.',
			inputSchema: firmaAnlegenSchema.shape,
			annotations: AENDERN
		},
		(a) => ausfuehren('firma_anlegen', () => firmaAnlegen(a, 'ki'))
	);
	server.registerTool(
		'firma_aendern',
		{
			title: 'Firma ändern',
			description:
				'Ändert eine Firma. Nur übergebene Felder werden geändert; gewerke und domains ersetzen die bisherige Liste.',
			inputSchema: { firmaId: id('der Firma'), ...firmaAendernSchema.shape },
			annotations: AENDERN
		},
		({ firmaId, ...e }) => ausfuehren('firma_aendern', () => firmaAendern(firmaId, e, 'ki'))
	);
	server.registerTool(
		'kontakt_hinzufuegen',
		{
			title: 'Kontakt hinzufügen',
			description:
				'Fügt einer Firma einen Ansprechpartner hinzu. Die Anrede bestimmt die Briefanrede in Mails („Sehr geehrter Herr …“).',
			inputSchema: { firmaId: id('der Firma'), ...kontaktSchema.shape },
			annotations: AENDERN
		},
		({ firmaId, ...e }) =>
			ausfuehren('kontakt_hinzufuegen', () => kontaktHinzufuegen(firmaId, e, 'ki'))
	);
	server.registerTool(
		'kontakt_aendern',
		{
			title: 'Kontakt ändern',
			description: 'Ändert einen Kontakt einer Firma. Nur übergebene Felder werden geändert.',
			inputSchema: {
				firmaId: id('der Firma'),
				kontaktId: id('des Kontakts'),
				...kontaktAendernSchema.shape
			},
			annotations: AENDERN
		},
		({ firmaId, kontaktId, ...e }) =>
			ausfuehren('kontakt_aendern', () => kontaktAendern(firmaId, kontaktId, e, 'ki'))
	);
	server.registerTool(
		'gewerke_auflisten',
		{
			title: 'Gewerke auflisten',
			description: 'Alle Gewerke (z. B. Dach, Fenster) mit Anzahl der Firmen.',
			annotations: LESEN
		},
		() => ausfuehren('gewerke_auflisten', () => gewerke())
	);

	// --- Vorlagen ----------------------------------------------------------
	server.registerTool(
		'vorlagen_auflisten',
		{
			title: 'Vorlagen auflisten',
			description: 'Mailvorlagen, optional nach Typ gefiltert.',
			inputSchema: { typ: z.enum(VORLAGEN_TYPEN).optional() },
			annotations: LESEN
		},
		(a) => ausfuehren('vorlagen_auflisten', () => vorlagenAuflisten(a.typ))
	);
	server.registerTool(
		'vorlage_lesen',
		{
			title: 'Vorlage lesen',
			description: 'Eine Vorlage mit Betreff, Inhalt (HTML und Text) und unbekannten Platzhaltern.',
			inputSchema: { vorlageId: id('der Vorlage') },
			annotations: LESEN
		},
		(a) => ausfuehren('vorlage_lesen', () => vorlageLesen(a.vorlageId))
	);
	server.registerTool(
		'vorlage_erstellen',
		{
			title: 'Vorlage erstellen',
			description: `Erstellt eine Mailvorlage. Inhalt als text (Absätze durch Leerzeilen) oder html. Platzhalter in doppelten geschweiften Klammern, z. B. {{anrede}}. Unbekannte Platzhalter werden als Warnung gemeldet. Verfügbar: ${PLATZHALTER.map((p) => `{{${p.name}}}`).join(', ')}.`,
			inputSchema: vorlageSchema.shape,
			annotations: AENDERN
		},
		(a) => ausfuehren('vorlage_erstellen', () => vorlageErstellen(a, 'ki'))
	);
	server.registerTool(
		'vorlage_aendern',
		{
			title: 'Vorlage ändern',
			description: 'Ändert eine Vorlage. Nur übergebene Felder werden geändert.',
			inputSchema: { vorlageId: id('der Vorlage'), ...vorlageAendernSchema.shape },
			annotations: AENDERN
		},
		({ vorlageId, ...e }) => ausfuehren('vorlage_aendern', () => vorlageAendern(vorlageId, e, 'ki'))
	);
	server.registerTool(
		'platzhalter_auflisten',
		{
			title: 'Platzhalter auflisten',
			description: 'Alle Platzhalter für Vorlagen mit Beschreibung und Beispiel.',
			annotations: LESEN
		},
		() =>
			ausfuehren('platzhalter_auflisten', () =>
				PLATZHALTER.map((p) => ({ ...p, platzhalter: `{{${p.name}}}` }))
			)
	);

	// --- Projekte (nur lesen) ---------------------------------------------
	server.registerTool(
		'projekte_auflisten',
		{
			title: 'Projekte auflisten',
			description:
				'Projekte mit Budget und Zahlen (Firmen, angefragt, geantwortet). Standard: aktive Projekte.',
			inputSchema: {
				status: z.enum(['aktiv', 'abgeschlossen', 'archiviert', 'alle']).optional()
			},
			annotations: LESEN
		},
		(a) => ausfuehren('projekte_auflisten', () => projekteAuflisten(a.status ?? 'aktiv'))
	);
	server.registerTool(
		'projekt_status',
		{
			title: 'Projektstatus',
			description:
				'Ein Projekt mit allen Firmen: Status, angefragt am, letzte Antwort, „noch keine Antwort“, Rückfragen, unzustellbar, aktuelles Angebot; dazu Aufgaben und Notizen. Beantwortet z. B. „Wer hat noch nicht geantwortet?“.',
			inputSchema: { projektId: id('des Projekts') },
			annotations: LESEN
		},
		(a) => ausfuehren('projekt_status', () => projektStatus(a.projektId))
	);
	server.registerTool(
		'angebote_vergleichen',
		{
			title: 'Angebote vergleichen',
			description:
				'Preisvergleich je Gewerk nach Brutto (aktuelles Angebot je Firma): günstigstes markiert, Differenz zum günstigsten in € und %, Abweichung zum Budget, weitere Kriterien, Firmen ohne Angebot.',
			inputSchema: { projektId: id('des Projekts') },
			annotations: LESEN
		},
		(a) => ausfuehren('angebote_vergleichen', () => angeboteVergleichen(a.projektId))
	);
	server.registerTool(
		'projekt_firma_details',
		{
			title: 'Firma im Projekt',
			description:
				'Eine Firma in einem Projekt: Status, alle Angebote mit weiteren Kriterien, Termine und Notizen. Die projektFirmaId steht in projekt_status.',
			inputSchema: { projektFirmaId: id('der Firma im Projekt') },
			annotations: LESEN
		},
		(a) => ausfuehren('projekt_firma_details', () => projektFirmaDetails(a.projektFirmaId))
	);
	server.registerTool(
		'mailverlauf_lesen',
		{
			title: 'Mailverlauf lesen',
			description:
				'Gesendete und empfangene Mails einer Firma im Projekt als Text (älteste zuerst, lange Texte gekürzt).',
			inputSchema: {
				projektFirmaId: id('der Firma im Projekt'),
				limit: z
					.number()
					.int()
					.min(1)
					.max(100)
					.optional()
					.describe('Anzahl der neuesten Mails (Standard 20)')
			},
			annotations: LESEN
		},
		(a) => ausfuehren('mailverlauf_lesen', () => mailverlaufLesen(a.projektFirmaId, a.limit ?? 20))
	);
	server.registerTool(
		'erinnerungen_lesen',
		{
			title: 'Offene Punkte',
			description:
				'Firmen ohne Antwort (Nachfassen fällig), fällige Erinnerungen, offene Rückfragen, unzustellbare Mails, bald ablaufende Angebote und fällige Aufgaben – für ein Projekt oder alle aktiven Projekte.',
			inputSchema: { projektId: id('des Projekts').optional() },
			annotations: LESEN
		},
		(a) => ausfuehren('erinnerungen_lesen', () => erinnerungenLesen(a.projektId))
	);
	server.registerTool(
		'termine_auflisten',
		{
			title: 'Termine',
			description:
				'Anstehende Termine (Besichtigungen, Telefonate …), optional je Projekt oder bis zu einem Datum.',
			inputSchema: {
				projektId: id('des Projekts').optional(),
				bis: z
					.string()
					.regex(/^\d{4}-\d{2}-\d{2}$/)
					.optional()
					.describe('Enddatum YYYY-MM-DD'),
				limit: z.number().int().min(1).max(100).optional()
			},
			annotations: LESEN
		},
		(a) =>
			ausfuehren('termine_auflisten', () =>
				termineLesen({
					projektId: a.projektId,
					bis: a.bis ? `${a.bis}T23:59` : undefined,
					limit: a.limit
				})
			)
	);
	server.registerTool(
		'suchen',
		{
			title: 'Volltextsuche',
			description:
				'Durchsucht Firmen, Kontakte, Projekte, Mails, Notizen und Dateien (inkl. PDF-Text).',
			inputSchema: {
				q: z.string().min(1).max(200).describe('Suchbegriffe'),
				limit: z.number().int().min(1).max(100).optional()
			},
			annotations: LESEN
		},
		(a) => ausfuehren('suchen', () => volltextSuche(a.q, a.limit ?? 30))
	);

	return server;
}

/** Bearbeitet eine MCP-Anfrage zustandslos (neuer Server je Anfrage, JSON-Antworten). */
export async function mcpAnfrage(request: Request, version: string): Promise<Response> {
	const server = erzeugeMcpServer(version);
	const transport = new WebStandardStreamableHTTPServerTransport({
		sessionIdGenerator: undefined,
		enableJsonResponse: true
	});
	await server.connect(transport);
	try {
		return await transport.handleRequest(request);
	} finally {
		// Bei JSON-Antworten ist die Arbeit mit handleRequest erledigt
		void transport.close();
		void server.close();
	}
}
