/**
 * Erlaubte Änderungen über REST-API und MCP: Firmen, Kontakte und Vorlagen anlegen/ändern.
 * Mails versenden, Status/Angebote ändern, Löschen und Einstellungen sind bewusst nicht möglich.
 */
import { z } from 'zod';
import { PLATZHALTER, unbekanntePlatzhalter } from '#lib/platzhalter.js';
import { VORLAGEN_TYPEN } from '../db/schema';
import { textZuHtml } from '../mail/html';
import type { Quelle } from '../services/aktivitaet';
import {
	firmaAktualisieren,
	firmaAnlegen as firmaAnlegenService,
	firmaHolen,
	kontakteDerFirma,
	kontaktSpeichern,
	moeglicheDuplikate,
	type Duplikat
} from '../services/firmen';
import { gewerkeListe } from '../services/stammdaten';
import { vorlageAktualisieren, vorlageAnlegen, vorlageHolen } from '../services/vorlagen';
import { firmaDetails, NichtGefunden, vorlageLesen } from './lesen';

/** Fehler durch ungültige Eingaben (→ HTTP 400 bzw. Tool-Fehler). */
export class Eingabefehler extends Error {}

const optText = (max: number) => z.string().trim().max(max).nullable().optional();

export const firmaFelder = {
	name: z.string().trim().min(1).max(200).describe('Firmenname'),
	gewerke: z
		.array(z.string().trim().min(1))
		.max(20)
		.optional()
		.describe(
			'Gewerke per Name, z. B. ["Dach", "Fenster"] (müssen in den Einstellungen existieren)'
		),
	domains: z
		.array(z.string().trim().min(3).max(200))
		.max(10)
		.optional()
		.describe('Mail-Domains der Firma, z. B. ["dach-muster.de"] (keine Freemail-Anbieter)'),
	website: optText(300).describe('Website'),
	telefon: optText(60).describe('Telefon'),
	anschrift: optText(500).describe('Anschrift (mehrzeilig möglich)'),
	bewertung: z.number().int().min(1).max(5).nullable().optional().describe('Bewertung 1–5 Sterne'),
	favorit: z.boolean().optional().describe('Als Favorit markieren')
};
export const firmaAnlegenSchema = z.object({
	...firmaFelder,
	trotzDuplikat: z
		.boolean()
		.optional()
		.describe('Auch anlegen, wenn mögliche Duplikate gefunden wurden (nur nach Rückfrage)')
});
export const firmaAendernSchema = z.object({
	...firmaFelder,
	name: firmaFelder.name.optional()
});

export const kontaktFelder = {
	anrede: z.enum(['herr', 'frau', 'keine']).describe('Anrede für die Briefanrede'),
	titel: optText(40).describe('Titel, z. B. Dr.'),
	vorname: optText(100),
	nachname: optText(100),
	rolle: optText(100).describe('Rolle, z. B. Geschäftsführer, Büro'),
	email: z.email().max(254).nullable().optional(),
	telefon: optText(60),
	hauptkontakt: z.boolean().optional().describe('Als Hauptkontakt (Empfänger von Anfragen) setzen')
};
export const kontaktSchema = z.object(kontaktFelder);
export const kontaktAendernSchema = z.object({
	...kontaktFelder,
	anrede: kontaktFelder.anrede.optional()
});

export const vorlageFelder = {
	name: z.string().trim().min(1).max(200).describe('Name der Vorlage'),
	typ: z.enum(VORLAGEN_TYPEN).describe('anfrage, nachfassen, absage, auftrag oder sonstiges'),
	betreff: z.string().trim().max(300).describe('Betreff, Platzhalter wie {{projekt}} möglich'),
	text: z
		.string()
		.max(50_000)
		.optional()
		.describe('Inhalt als Klartext (Absätze durch Leerzeilen); alternativ html'),
	html: z.string().max(200_000).optional().describe('Inhalt als HTML (wird bereinigt)'),
	signatur: z.boolean().optional().describe('Signatur anhängen (Standard: ja)')
};
export const vorlageSchema = z.object(vorlageFelder);
export const vorlageAendernSchema = z.object({
	...vorlageFelder,
	name: vorlageFelder.name.optional(),
	typ: vorlageFelder.typ.optional(),
	betreff: vorlageFelder.betreff.optional()
});

function gewerkIds(namen: string[] | undefined): number[] | undefined {
	if (!namen) return undefined;
	const alle = gewerkeListe();
	const ids: number[] = [];
	const unbekannt: string[] = [];
	for (const n of namen) {
		const g = alle.find((x) => x.name.toLowerCase() === n.toLowerCase());
		if (g) ids.push(g.id);
		else unbekannt.push(n);
	}
	if (unbekannt.length) {
		throw new Eingabefehler(
			`Unbekannte Gewerke: ${unbekannt.join(', ')}. Vorhanden: ${alle.map((g) => g.name).join(', ')}.`
		);
	}
	return ids;
}

/** Fachliche Fehler der Services (z. B. Freemail-Domain) als Eingabefehler weiterreichen. */
function alsEingabefehler<T>(fn: () => T): T {
	try {
		return fn();
	} catch (e) {
		if (e instanceof NichtGefunden || e instanceof Eingabefehler) throw e;
		throw new Eingabefehler((e as Error).message);
	}
}

export type FirmaAnlegenErgebnis =
	| { angelegt: true; firma: ReturnType<typeof firmaDetails> }
	| { angelegt: false; duplikate: Duplikat[]; hinweis: string };

/** Legt eine Firma an; meldet mögliche Duplikate (Name/Domain), statt doppelt anzulegen. */
export function firmaAnlegen(
	e: z.infer<typeof firmaAnlegenSchema>,
	quelle: Quelle
): FirmaAnlegenErgebnis {
	const ids = gewerkIds(e.gewerke);
	if (!e.trotzDuplikat) {
		const duplikate = moeglicheDuplikate({ name: e.name, domains: e.domains ?? [] });
		if (duplikate.length) {
			return {
				angelegt: false,
				duplikate,
				hinweis:
					'Es gibt bereits ähnliche Firmen. Bitte prüfen; zum Anlegen trotzdem erneut mit trotzDuplikat=true aufrufen.'
			};
		}
	}
	const f = alsEingabefehler(() =>
		firmaAnlegenService(
			{
				name: e.name,
				anschrift: e.anschrift,
				website: e.website,
				telefon: e.telefon,
				bewertung: e.bewertung,
				favorit: e.favorit,
				gewerkIds: ids,
				domains: e.domains
			},
			quelle
		)
	);
	return { angelegt: true, firma: firmaDetails(f.id) };
}

export function firmaAendern(id: number, e: z.infer<typeof firmaAendernSchema>, quelle: Quelle) {
	if (!firmaHolen(id)) throw new NichtGefunden('Firma');
	const ids = gewerkIds(e.gewerke);
	alsEingabefehler(() =>
		firmaAktualisieren(
			id,
			{
				...(e.name !== undefined && { name: e.name }),
				...(e.anschrift !== undefined && { anschrift: e.anschrift }),
				...(e.website !== undefined && { website: e.website }),
				...(e.telefon !== undefined && { telefon: e.telefon }),
				...(e.bewertung !== undefined && { bewertung: e.bewertung }),
				...(e.favorit !== undefined && { favorit: e.favorit }),
				...(ids && { gewerkIds: ids }),
				...(e.domains && { domains: e.domains })
			},
			quelle
		)
	);
	return firmaDetails(id);
}

export function kontaktHinzufuegen(
	firmaId: number,
	e: z.infer<typeof kontaktSchema>,
	quelle: Quelle
) {
	if (!firmaHolen(firmaId)) throw new NichtGefunden('Firma');
	if (!e.nachname && !e.vorname && !e.email) {
		throw new Eingabefehler('Bitte mindestens Name oder E-Mail-Adresse angeben.');
	}
	const k = alsEingabefehler(() => kontaktSpeichern(firmaId, e, undefined, quelle));
	return { kontaktId: k.id, firma: firmaDetails(firmaId) };
}

export function kontaktAendern(
	firmaId: number,
	kontaktId: number,
	e: z.infer<typeof kontaktAendernSchema>,
	quelle: Quelle
) {
	const alt = kontakteDerFirma(firmaId).find((k) => k.id === kontaktId);
	if (!alt) throw new NichtGefunden('Kontakt');
	alsEingabefehler(() =>
		kontaktSpeichern(
			firmaId,
			{
				anrede: e.anrede ?? alt.anrede,
				titel: e.titel !== undefined ? e.titel : alt.titel,
				vorname: e.vorname !== undefined ? e.vorname : alt.vorname,
				nachname: e.nachname !== undefined ? e.nachname : alt.nachname,
				rolle: e.rolle !== undefined ? e.rolle : alt.rolle,
				email: e.email !== undefined ? e.email : alt.email,
				telefon: e.telefon !== undefined ? e.telefon : alt.telefon,
				hauptkontakt: e.hauptkontakt ?? alt.hauptkontakt
			},
			kontaktId,
			quelle
		)
	);
	return firmaDetails(firmaId);
}

function inhaltHtml(e: { text?: string; html?: string }): string | undefined {
	if (e.html !== undefined) return e.html;
	if (e.text !== undefined) return textZuHtml(e.text);
	return undefined;
}

const platzhalterHinweis = () =>
	`Verfügbare Platzhalter: ${PLATZHALTER.map((p) => `{{${p.name}}}`).join(', ')}`;

export function vorlageErstellen(e: z.infer<typeof vorlageSchema>, quelle: Quelle) {
	const html = inhaltHtml(e);
	if (html === undefined) throw new Eingabefehler('Bitte text oder html angeben.');
	const v = alsEingabefehler(() =>
		vorlageAnlegen(
			{ name: e.name, typ: e.typ, betreff: e.betreff, html, signatur: e.signatur ?? true },
			quelle
		)
	);
	const unbekannt = unbekanntePlatzhalter(`${v.betreff} ${v.html}`);
	return {
		vorlage: vorlageLesen(v.id),
		warnung: unbekannt.length
			? `Unbekannte Platzhalter: ${unbekannt.map((n) => `{{${n}}}`).join(', ')}. ${platzhalterHinweis()}`
			: null
	};
}

export function vorlageAendern(
	id: number,
	e: z.infer<typeof vorlageAendernSchema>,
	quelle: Quelle
) {
	if (!vorlageHolen(id)) throw new NichtGefunden('Vorlage');
	const html = inhaltHtml(e);
	alsEingabefehler(() =>
		vorlageAktualisieren(
			id,
			{
				...(e.name !== undefined && { name: e.name }),
				...(e.typ !== undefined && { typ: e.typ }),
				...(e.betreff !== undefined && { betreff: e.betreff }),
				...(html !== undefined && { html }),
				...(e.signatur !== undefined && { signatur: e.signatur })
			},
			quelle
		)
	);
	const v = vorlageLesen(id);
	return {
		vorlage: v,
		warnung: v.unbekanntePlatzhalter.length
			? `Unbekannte Platzhalter: ${v.unbekanntePlatzhalter.map((n) => `{{${n}}}`).join(', ')}. ${platzhalterHinweis()}`
			: null
	};
}

export { platzhalterHinweis };
