/**
 * Lesende Abfragen für REST-API, MCP und Widget. Liefert kompakte, JSON-taugliche Daten
 * (kein HTML, Beträge in Cent und formatiert), damit Programme und KI sie direkt nutzen können.
 */
import { euro, heute } from '#lib/format.js';
import { angeboteDerFirma } from '../services/angebote';
import { aufgabenDesProjekts, faelligeAufgaben } from '../services/aufgaben';
import { getEinstellung } from '../services/einstellungen';
import {
	firmaHolen,
	firmenListe,
	kontakteDerFirma,
	projekteDerFirma,
	type FirmaListenZeile,
	type FirmenFilter,
	type Kontakt
} from '../services/firmen';
import {
	ablaufendeAngebote,
	erinnerungenFaellig,
	nachfassenFaellig,
	offeneRueckfragen,
	unzustellbare
} from '../services/hinweise';
import { anzahlEingang, mailVerlauf } from '../services/mails';
import { notizenFuer } from '../services/notizen';
import { preisvergleich } from '../services/preisvergleich';
import {
	aktiveProjektFirmen,
	projektBudgets,
	projektFirmaHolen,
	projektFirmen,
	projekteListe,
	projektHolen,
	type ProjektFirmaZeile,
	type ProjektStatus
} from '../services/projekte';
import { gewerkeListe } from '../services/stammdaten';
import { suchen } from '../services/suche';
import { anstehendeTermine, termineDerFirma, terminArtLabel } from '../services/termine';
import {
	VORLAGEN_TYP_LABEL,
	vorlageHolen,
	vorlagenListe,
	type VorlagenTyp
} from '../services/vorlagen';
import { unbekanntePlatzhalter } from '#lib/platzhalter.js';
import { htmlZuText } from '../mail/html';

export class NichtGefunden extends Error {
	constructor(was: string) {
		super(`${was} nicht gefunden.`);
	}
}

const betrag = (cent: number | null) => (cent === null ? null : { cent, text: euro(cent) });

/** Lokale Zeit `YYYY-MM-DDTHH:mm` (Termine werden so gespeichert). */
export function lokalJetzt(jetzt = new Date()): string {
	const p = (n: number) => String(n).padStart(2, '0');
	return `${heute(jetzt)}T${p(jetzt.getHours())}:${p(jetzt.getMinutes())}`;
}

// ---------------------------------------------------------------------------
// Firmen
// ---------------------------------------------------------------------------

function kontaktKurz(k: Kontakt) {
	return {
		id: k.id,
		anrede: k.anrede,
		titel: k.titel,
		vorname: k.vorname,
		nachname: k.nachname,
		rolle: k.rolle,
		email: k.email,
		telefon: k.telefon,
		hauptkontakt: k.hauptkontakt
	};
}

function firmaKurz(f: FirmaListenZeile) {
	return {
		id: f.id,
		name: f.name,
		gewerke: f.gewerke.map((g) => g.name),
		domains: f.domains,
		website: f.website,
		telefon: f.telefon,
		anschrift: f.anschrift,
		bewertung: f.bewertung,
		favorit: f.favorit,
		hauptkontakt: f.hauptkontakt ? kontaktKurz(f.hauptkontakt) : null,
		projekte: f.projekte
	};
}

export function firmenSuchen(
	filter: {
		suche?: string;
		gewerk?: string;
		domain?: string;
		minBewertung?: number;
		favorit?: boolean;
	},
	limit = 50
) {
	const f: FirmenFilter = {
		suche: filter.suche ?? null,
		domain: filter.domain ?? null,
		minBewertung: filter.minBewertung ?? null,
		favorit: filter.favorit
	};
	if (filter.gewerk) {
		const g = gewerkeListe().find((x) => x.name.toLowerCase() === filter.gewerk!.toLowerCase());
		if (!g) return [];
		f.gewerkId = g.id;
	}
	return firmenListe(f, Math.min(Math.max(limit, 1), 200)).map(firmaKurz);
}

export function firmaDetails(id: number) {
	const f = firmaHolen(id);
	if (!f) throw new NichtGefunden('Firma');
	return {
		...firmaKurz(f),
		kontakte: kontakteDerFirma(id).map(kontaktKurz),
		projekte: projekteDerFirma(id).map((p) => ({
			projektFirmaId: p.projektFirmaId,
			projektId: p.projektId,
			projekt: p.projektTitel,
			projektStatus: p.projektStatus,
			gewerk: p.gewerkName,
			status: p.statusName,
			angefragtAm: p.angefragtAm,
			aktuellesAngebot: betrag(p.bruttoCent)
		})),
		notizen: notizenFuer({ firmaId: id }).map((n) => ({ text: n.text, am: n.erstelltAm }))
	};
}

export function gewerke() {
	return gewerkeListe().map((g) => ({ id: g.id, name: g.name, firmen: g.firmen }));
}

// ---------------------------------------------------------------------------
// Projekte
// ---------------------------------------------------------------------------

export function projekteAuflisten(status: ProjektStatus | 'alle' = 'aktiv') {
	return projekteListe({ status }).map((p) => ({
		id: p.id,
		titel: p.titel,
		status: p.status,
		adresse: p.adresse,
		antwortfrist: p.antwortfrist,
		budget: betrag(p.budgetCent),
		firmen: p.firmen,
		angefragt: p.angefragt,
		geantwortet: p.geantwortet,
		erstelltAm: p.erstelltAm
	}));
}

function pfStatus(f: ProjektFirmaZeile) {
	return {
		projektFirmaId: f.id,
		firmaId: f.firmaId,
		firma: f.firmaName,
		gewerk: f.gewerkName,
		status: f.statusName,
		abgeschlossen: f.statusAbgeschlossen,
		angefragtAm: f.angefragtAm,
		letzteAntwortAm: f.letzteAntwortAm,
		nochKeineAntwort: !!f.angefragtAm && !f.letzteAntwortAm,
		erinnerungAm: f.erinnerungAm,
		rueckfrageOffen: f.rueckfrageOffen,
		unzustellbar: f.unzustellbar ? { grund: f.unzustellbar.grund, am: f.unzustellbar.am } : null,
		email: f.hauptkontaktEmail
	};
}

/** Projekt mit allen Firmen, Status, aktuellem Angebot und offenen Punkten. */
export function projektStatus(projektId: number) {
	const p = projektHolen(projektId);
	if (!p) throw new NichtGefunden('Projekt');
	const firmen = projektFirmen(projektId);
	const angebote = new Map(
		firmen.map((f) => [f.id, angeboteDerFirma(f.id).find((a) => a.aktuell) ?? null])
	);
	return {
		id: p.id,
		titel: p.titel,
		status: p.status,
		beschreibung: p.beschreibung,
		adresse: p.adresse,
		antwortfrist: p.antwortfrist,
		budget: betrag(p.budgetCent),
		budgetsJeGewerk: projektBudgets(projektId).map((b) => ({
			gewerk: b.name,
			budget: betrag(b.budgetCent)
		})),
		firmen: firmen.map((f) => {
			const a = angebote.get(f.id);
			return {
				...pfStatus(f),
				aktuellesAngebot: a
					? { brutto: betrag(a.bruttoCent), gueltigBis: a.gueltigBis, bezeichnung: a.bezeichnung }
					: null
			};
		}),
		aufgaben: aufgabenDesProjekts(projektId).map((a) => ({
			text: a.text,
			faelligAm: a.faelligAm,
			erledigt: a.erledigt
		})),
		notizen: notizenFuer({ projektId }).map((n) => ({ text: n.text, am: n.erstelltAm }))
	};
}

/** Preisvergleich je Gewerk mit günstigstem Angebot, Differenzen und Budget. */
export function angeboteVergleichen(projektId: number) {
	if (!projektHolen(projektId)) throw new NichtGefunden('Projekt');
	const { gruppen, kriterien } = preisvergleich(projektId);
	return {
		gruppen: gruppen.map((g) => ({
			gewerk: g.gewerkName,
			budget: betrag(g.budgetCent),
			angebote: g.angebote.map((a) => ({
				projektFirmaId: a.pf.id,
				firma: a.pf.firmaName,
				bezeichnung: a.bezeichnung,
				brutto: betrag(a.bruttoCent),
				guenstigstes: a.guenstigst,
				differenzZumGuenstigsten: { ...betrag(a.differenzCent)!, prozent: a.differenzProzent },
				zumBudget:
					a.budgetDiffCent === null
						? null
						: { ...betrag(a.budgetDiffCent)!, prozent: a.budgetDiffProzent },
				gueltigBis: a.gueltigBis,
				kriterien: Object.fromEntries(
					kriterien.map((k) => [k.name, a.kriterien[k.schluessel] ?? null])
				)
			})),
			ohneAngebot: g.ohneAngebot.map((f) => f.firmaName)
		}))
	};
}

/** Details zu einer Firma im Projekt: Status, alle Angebote, Termine, Notizen. */
export function projektFirmaDetails(projektFirmaId: number) {
	const f = projektFirmaHolen(projektFirmaId);
	if (!f) throw new NichtGefunden('Firma im Projekt');
	const kriterien = getEinstellung('angebot.kriterien');
	return {
		projektId: f.projektId,
		projekt: f.projektTitel,
		...pfStatus(f),
		angebote: angeboteDerFirma(projektFirmaId).map((a) => ({
			id: a.id,
			bezeichnung: a.bezeichnung,
			brutto: betrag(a.bruttoCent),
			netto: betrag(a.nettoCent),
			datum: a.datum,
			gueltigBis: a.gueltigBis,
			aktuell: a.aktuell,
			kriterien: Object.fromEntries(
				kriterien.map((k) => [k.name, a.kriterien?.[k.schluessel] ?? null])
			),
			dateien: a.dateien.map((d) => d.name)
		})),
		termine: termineDerFirma(projektFirmaId).map((t) => ({
			art: terminArtLabel(t.art),
			beginn: t.beginn,
			dauerMinuten: t.dauerMinuten,
			ort: t.ort,
			notiz: t.notiz
		})),
		notizen: notizenFuer({ projektFirmaId }).map((n) => ({ text: n.text, am: n.erstelltAm }))
	};
}

/** Mailverlauf als Text (neueste zuletzt), ohne HTML; lange Texte gekürzt. */
export function mailverlaufLesen(projektFirmaId: number, limit = 20, maxZeichen = 4000) {
	const f = projektFirmaHolen(projektFirmaId);
	if (!f) throw new NichtGefunden('Firma im Projekt');
	const mails = mailVerlauf(projektFirmaId).filter(
		(m) => m.richtung === 'ein' || m.versandStatus === 'gesendet'
	);
	return {
		firma: f.firmaName,
		projekt: f.projektTitel,
		anzahl: mails.length,
		mails: mails.slice(-Math.min(Math.max(limit, 1), 100)).map((m) => {
			const text = (m.text ?? (m.html ? htmlZuText(m.html) : '')).trim();
			return {
				id: m.id,
				richtung: m.richtung === 'ein' ? 'empfangen' : 'gesendet',
				datum: m.datum,
				von: m.vonName ? `${m.vonName} <${m.von}>` : m.von,
				an: m.an,
				betreff: m.betreff,
				art: m.art,
				text: text.length > maxZeichen ? `${text.slice(0, maxZeichen)} … [gekürzt]` : text,
				anhaenge: m.anhaenge.map((a) => a.name)
			};
		})
	};
}

/** Offene Punkte: wer hat nicht geantwortet, Erinnerungen, Rückfragen, Ablauf, Aufgaben. */
export function erinnerungenLesen(projektId?: number) {
	if (projektId !== undefined && !projektHolen(projektId)) throw new NichtGefunden('Projekt');
	const tag = heute();
	const kurz = (f: ProjektFirmaZeile) => ({
		projektFirmaId: f.id,
		firma: f.firmaName,
		projekt: f.projektTitel
	});
	return {
		ohneAntwort: nachfassenFaellig(projektId).map((f) => ({
			...kurz(f),
			letzterVersand: f.letzterVersand,
			tage: f.tage
		})),
		nachfassenNachTagen: getEinstellung('erinnerung.nachfassenTage'),
		erinnerungenFaellig: erinnerungenFaellig(projektId, tag).map((f) => ({
			...kurz(f),
			erinnerungAm: f.erinnerungAm
		})),
		offeneRueckfragen: offeneRueckfragen(projektId).map(kurz),
		unzustellbar: unzustellbare(projektId).map((f) => ({
			...kurz(f),
			grund: f.unzustellbar?.grund ?? ''
		})),
		ablaufendeAngebote: ablaufendeAngebote(projektId).map((a) => ({
			...kurz(a.pf),
			brutto: betrag(a.bruttoCent),
			gueltigBis: a.gueltigBis
		})),
		faelligeAufgaben: faelligeAufgaben(tag)
			.filter((a) => projektId === undefined || a.projektId === projektId)
			.map((a) => ({ text: a.text, faelligAm: a.faelligAm, projektId: a.projektId }))
	};
}

export function termineLesen(optionen: { projektId?: number; bis?: string; limit?: number } = {}) {
	return anstehendeTermine({
		projektId: optionen.projektId,
		ab: lokalJetzt(),
		bis: optionen.bis,
		limit: Math.min(Math.max(optionen.limit ?? 20, 1), 100)
	}).map((t) => ({
		art: terminArtLabel(t.art),
		beginn: t.beginn,
		dauerMinuten: t.dauerMinuten,
		ort: t.ort,
		notiz: t.notiz,
		firma: t.pf.firmaName,
		projekt: t.pf.projektTitel,
		projektFirmaId: t.pf.id
	}));
}

// ---------------------------------------------------------------------------
// Vorlagen
// ---------------------------------------------------------------------------

export function vorlagenAuflisten(typ?: VorlagenTyp) {
	return vorlagenListe(typ ?? null).map((v) => ({
		id: v.id,
		name: v.name,
		typ: v.typ,
		typLabel: VORLAGEN_TYP_LABEL[v.typ],
		betreff: v.betreff
	}));
}

export function vorlageLesen(id: number) {
	const v = vorlageHolen(id);
	if (!v) throw new NichtGefunden('Vorlage');
	return {
		id: v.id,
		name: v.name,
		typ: v.typ,
		betreff: v.betreff,
		html: v.html,
		text: htmlZuText(v.html),
		signatur: v.signatur,
		unbekanntePlatzhalter: unbekanntePlatzhalter(`${v.betreff} ${v.html}`)
	};
}

// ---------------------------------------------------------------------------
// Suche & Widget
// ---------------------------------------------------------------------------

export function volltextSuche(q: string, limit = 30) {
	const ohneHtml = (s: string) =>
		s
			.replace(/<\/?mark>/g, '')
			.replace(/&lt;/g, '<')
			.replace(/&gt;/g, '>')
			.replace(/&quot;/g, '"')
			.replace(/&#39;/g, "'")
			.replace(/&amp;/g, '&');
	return suchen(q, Math.min(Math.max(limit, 1), 100)).map((t) => ({
		typ: t.typ,
		titel: ohneHtml(t.titel),
		untertitel: t.untertitel,
		ausschnitt: ohneHtml(t.ausschnitt),
		pfad: t.href
	}));
}

/** Daten für das iPhone-Widget (feste Auswahl). */
export function widgetDaten(jetzt = new Date()) {
	const offen = aktiveProjektFirmen().filter(
		(f) => f.angefragtAm && !f.letzteAntwortAm && !f.statusAbgeschlossen && !f.unzustellbar
	);
	return {
		stand: jetzt.toISOString(),
		offeneAntworten: offen.length,
		eingang: anzahlEingang(),
		rueckfragen: offeneRueckfragen().length,
		termine: anstehendeTermine({ ab: lokalJetzt(jetzt), limit: 3 }).map((t) => ({
			beginn: t.beginn,
			art: terminArtLabel(t.art),
			firma: t.pf.firmaName,
			projekt: t.pf.projektTitel
		}))
	};
}
