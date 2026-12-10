import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { ImapFlow } from 'imapflow';
import { simpleParser, type AddressObject, type ParsedMail } from 'mailparser';
import { sha256 } from '../crypto';
import { getDb } from '../db/instance';
import { firmaDomain, kontakt, mail, mailAnhang, projekt, projektFirma } from '../db/schema';
import { log } from '../log';
import { protokolliere } from '../services/aktivitaet';
import { dateiSpeichern } from '../services/dateien';
import { meldeErfolg, meldeFehler } from '../services/dienste';
import { getEinstellung, setEinstellung } from '../services/einstellungen';
import {
	domainAusEmail,
	istFreieDomain,
	kontaktSpeichern,
	type KontaktEingabe
} from '../services/firmen';
import { protokolliereFehler } from '../services/protokoll';
import { appUrl, benachrichtige, imapStoerungMelden } from '../services/pushover';
import { projektFirmaHolen, statusAutomatik } from '../services/projekte';
import {
	istAutomatischeAntwort,
	istUnzustellbar,
	messageIds,
	normalisiereAdresse,
	parseKopfzeilen,
	rueckkehrDatum,
	werteBounceAus,
	type Kopfzeilen
} from './erkennung';
import { bereinigeMailHtml, textZuHtml } from './html';
import { imapKonfiguriert, mailKonto, mitImap } from './konto';

/** Header, die für die Erkennung vorab (ohne Mailinhalt) geladen werden. */
const KOPF_FELDER = [
	'in-reply-to',
	'references',
	'content-type',
	'auto-submitted',
	'x-autoreply',
	'x-autorespond',
	'x-autoresponder',
	'x-auto-response-suppress',
	'precedence'
];

type Ziel = { projektFirmaId: number; projektId: number; firmaId: number };

/**
 * Toleranz beim Vergleich „Mail nach dem ersten Versand“: IMAP liefert das Eingangsdatum nur
 * sekundengenau, und die Uhr des Mailservers kann abweichen.
 */
const TOLERANZ_MS = 10 * 60_000;
function mitToleranz(iso: string): string {
	return new Date(new Date(iso).getTime() - TOLERANZ_MS).toISOString();
}

export type Entscheidung =
	| { art: 'zuordnen'; ziel: Ziel }
	| { art: 'offen'; firmaId: number | null; vorschlag: Ziel | null }
	| { art: 'ignorieren' };

/** Firmen im Projekt, die in einem aktiven Projekt angefragt wurden (Kandidaten für Antworten). */
function aktiveAnfragen() {
	return getDb()
		.select({
			projektFirmaId: projektFirma.id,
			projektId: projektFirma.projektId,
			firmaId: projektFirma.firmaId,
			seit: projekt.ersterVersandAm
		})
		.from(projektFirma)
		.innerJoin(projekt, eq(projekt.id, projektFirma.projektId))
		.where(
			and(
				eq(projekt.status, 'aktiv'),
				isNotNull(projekt.ersterVersandAm),
				isNotNull(projektFirma.angefragtAm)
			)
		)
		.all();
}

/** Firmen, zu denen die Absenderadresse passt (Kontaktadresse oder Firmendomain). */
export function firmenZuAdresse(adresse: string): number[] {
	const a = normalisiereAdresse(adresse);
	if (!a) return [];
	const db = getDb();
	const ids = new Set(
		db
			.select({ id: kontakt.firmaId })
			.from(kontakt)
			.where(eq(kontakt.email, a))
			.all()
			.map((r) => r.id)
	);
	const domain = domainAusEmail(a);
	if (domain && !istFreieDomain(domain)) {
		// Auch Subdomains (mail.firma.de → firma.de)
		const teile = domain.split('.');
		const varianten = teile.slice(0, -1).map((_, i) => teile.slice(i).join('.'));
		for (const r of db
			.select({ id: firmaDomain.firmaId })
			.from(firmaDomain)
			.where(inArray(firmaDomain.domain, varianten))
			.all()) {
			ids.add(r.id);
		}
	}
	return [...ids];
}

/** Firmen im Projekt, auf deren App-Mails die Header verweisen. */
function zieleAusHeadern(ids: string[]): Ziel[] {
	if (ids.length === 0) return [];
	const zeilen = getDb()
		.select({
			projektFirmaId: mail.projektFirmaId,
			projektId: mail.projektId,
			firmaId: mail.firmaId
		})
		.from(mail)
		.where(and(inArray(mail.messageId, ids), isNotNull(mail.projektFirmaId)))
		.all();
	const ziele = new Map<number, Ziel>();
	for (const z of zeilen) {
		if (z.projektFirmaId && z.projektId && z.firmaId) ziele.set(z.projektFirmaId, z as Ziel);
	}
	return [...ziele.values()];
}

/**
 * Entscheidet nach Plan 3.3, ob und wohin eine eingehende Mail gehört.
 * `datum` ist der Eingangszeitpunkt (ISO); berücksichtigt werden nur aktive Projekte,
 * deren erster Versand davor liegt.
 */
export function entscheideZuordnung(e: {
	von: string;
	refs: string[];
	datum: string;
}): Entscheidung {
	const kandidaten = aktiveAnfragen().filter((k) => k.seit && mitToleranz(k.seit) <= e.datum);
	const aktiv = new Set(kandidaten.map((k) => k.projektFirmaId));
	const ausHeadern = zieleAusHeadern(e.refs).filter((z) => aktiv.has(z.projektFirmaId));
	const firmen = firmenZuAdresse(e.von);

	if (firmen.length > 0) {
		const eigene = kandidaten.filter((k) => firmen.includes(k.firmaId));
		if (eigene.length === 1) return { art: 'zuordnen', ziel: eigene[0] };
		if (eigene.length > 1) {
			const treffer = ausHeadern.filter((z) =>
				eigene.some((k) => k.projektFirmaId === z.projektFirmaId)
			);
			if (treffer.length === 1) return { art: 'zuordnen', ziel: treffer[0] };
			return { art: 'offen', firmaId: firmen.length === 1 ? firmen[0] : null, vorschlag: null };
		}
	}
	// Unbekannter Absender (oder Firma ohne aktive Anfrage), aber Antwort auf eine App-Mail
	if (ausHeadern.length > 0) {
		return {
			art: 'offen',
			firmaId: firmen.length === 1 ? firmen[0] : ausHeadern[0].firmaId,
			vorschlag: ausHeadern[0]
		};
	}
	return { art: 'ignorieren' };
}

// ---------------------------------------------------------------------------
// Speichern
// ---------------------------------------------------------------------------

function adressen(a: AddressObject | AddressObject[] | undefined): string[] {
	if (!a) return [];
	return (Array.isArray(a) ? a : [a])
		.flatMap((x) => x.value)
		.map((v) => normalisiereAdresse(v.address))
		.filter(Boolean);
}

/** Header aus mailparser als einfache Name → Text-Zuordnung (für die Erkennung). */
function kopfAusParser(p: ParsedMail): Kopfzeilen {
	const kopf: Kopfzeilen = {};
	for (const [name, wert] of p.headers) {
		if (typeof wert === 'string') kopf[name] = wert;
		else if (
			wert &&
			typeof wert === 'object' &&
			'value' in wert &&
			typeof wert.value === 'string'
		) {
			const params = 'params' in wert && wert.params ? Object.entries(wert.params) : [];
			kopf[name] = [wert.value, ...params.map(([k, v]) => `${k}=${String(v)}`)].join('; ');
		}
	}
	return kopf;
}

function referenzenAus(p: ParsedMail): string[] {
	const refs = Array.isArray(p.references) ? p.references : p.references ? [p.references] : [];
	return [...new Set([...refs.flatMap((r) => messageIds(r)), ...messageIds(p.inReplyTo)])];
}

export type EingangsOptionen = {
	ordner?: string | null;
	uid?: number | null;
	eingang?: Date | null;
};

export type EingangsErgebnis =
	| {
			status: 'gespeichert';
			mailId: number;
			zuordnung: 'automatisch' | 'offen';
			unzustellbar: boolean;
	  }
	| { status: 'doppelt' | 'ignoriert' };

/**
 * Verarbeitet eine eingehende Mail (Rohdaten): erkennt Bounces und Abwesenheitsnotizen,
 * ordnet zu und speichert Mail, Rohdatei und Anhänge. Fremde Mails werden nicht gespeichert.
 */
export async function verarbeiteEingang(
	roh: Buffer,
	opt: EingangsOptionen = {}
): Promise<EingangsErgebnis> {
	const p = await simpleParser(roh, { skipImageLinks: true, skipTextToHtml: true });
	const messageId = p.messageId?.trim() || `<${sha256(roh)}@angebotssucher.local>`;
	const db = getDb();
	const vorhanden = db
		.select({ id: mail.id })
		.from(mail)
		.where(and(eq(mail.messageId, messageId), eq(mail.richtung, 'ein')))
		.get();
	if (vorhanden) return { status: 'doppelt' };

	const von = normalisiereAdresse(p.from?.value[0]?.address);
	const vonName = p.from?.value[0]?.name || null;
	const betreff = p.subject ?? '';
	const kopf = kopfAusParser(p);
	const eingang = (opt.eingang ?? p.date ?? new Date()).toISOString();
	const datum = (p.date ?? opt.eingang ?? new Date()).toISOString();

	let entscheidung: Entscheidung;
	let unzustellbar = false;
	let bounceInfo: ReturnType<typeof werteBounceAus> | null = null;

	if (istUnzustellbar(kopf, von, betreff)) {
		// Original-Mail über die enthaltene Message-ID finden
		const teile = [
			p.text ?? '',
			...p.attachments
				.filter((a) => /^(message\/|text\/rfc822-headers|text\/plain)/i.test(a.contentType))
				.map((a) => a.content.toString('utf8'))
		].join('\n');
		bounceInfo = werteBounceAus(teile);
		const ziele = zieleAusHeadern([...bounceInfo.messageIds, ...referenzenAus(p)]);
		if (ziele.length === 0) return { status: 'ignoriert' };
		unzustellbar = true;
		entscheidung = { art: 'zuordnen', ziel: ziele[0] };
	} else {
		entscheidung = entscheideZuordnung({ von, refs: referenzenAus(p), datum: eingang });
	}
	if (entscheidung.art === 'ignorieren') return { status: 'ignoriert' };

	const automatisch = !unzustellbar && istAutomatischeAntwort(kopf, betreff);
	const rueckkehr = automatisch
		? rueckkehrDatum(`${betreff}\n${p.text ?? ''}`, new Date(datum))
		: null;

	// Rohdatei und Anhänge speichern
	const rohDatei = dateiSpeichern(`mail-${datum.slice(0, 10)}.eml`, roh, {
		mime: 'message/rfc822'
	});
	const anhaenge = p.attachments.map((a) => ({
		datei: dateiSpeichern(a.filename || 'anhang', a.content, {
			mime: a.contentType || 'application/octet-stream'
		}),
		inline: a.contentDisposition === 'inline' && !!a.cid,
		cid: a.cid ?? null
	}));

	const ziel = entscheidung.art === 'zuordnen' ? entscheidung.ziel : entscheidung.vorschlag;
	const zugeordnet = entscheidung.art === 'zuordnen';
	const html =
		typeof p.html === 'string' && p.html ? bereinigeMailHtml(p.html) : textZuHtml(p.text ?? '');

	const m = db.transaction(() => {
		const zeile = db
			.insert(mail)
			.values({
				richtung: 'ein',
				projektId: zugeordnet ? ziel!.projektId : null,
				projektFirmaId: zugeordnet ? ziel!.projektFirmaId : null,
				firmaId: zugeordnet
					? ziel!.firmaId
					: entscheidung.art === 'offen'
						? entscheidung.firmaId
						: null,
				messageId,
				inReplyTo: messageIds(p.inReplyTo)[0] ?? null,
				referenzen: referenzenAus(p).join(' ') || null,
				von,
				vonName,
				an: adressen(p.to),
				cc: adressen(p.cc),
				betreff,
				text: p.text ?? null,
				html,
				datum,
				zuordnung: zugeordnet ? 'automatisch' : 'offen',
				automatisch,
				rueckkehrAm: rueckkehr,
				unzustellbar,
				imapOrdner: opt.ordner ?? null,
				imapUid: opt.uid ?? null,
				rohDateiId: rohDatei.id,
				gelesen: false
			})
			.returning()
			.get();
		for (const a of anhaenge) {
			db.insert(mailAnhang)
				.values({ mailId: zeile.id, dateiId: a.datei.id, inline: a.inline, contentId: a.cid })
				.run();
		}
		return zeile;
	});

	if (zugeordnet) {
		nachZuordnung(m.id, bounceInfo);
		const pf = projektFirmaHolen(ziel!.projektFirmaId);
		if (unzustellbar) {
			await benachrichtige('unzustellbar', {
				titel: `Unzustellbar: ${pf?.firmaName ?? 'Firma'}`,
				text: `${bounceInfo?.adresse ? `${bounceInfo.adresse}: ` : ''}${bounceInfo?.grund ?? ''}`,
				url: appUrl(`/projekte/${ziel!.projektId}/firmen/${ziel!.projektFirmaId}`)
			});
		} else if (!automatisch) {
			await benachrichtige('antwort', {
				titel: `Antwort von ${pf?.firmaName ?? von}`,
				text: `${betreff}${pf ? `\n${pf.projektTitel}` : ''}`,
				url: appUrl(`/mails/${m.id}`)
			});
		}
	} else {
		log.info('mail', `Neue Mail im Eingang zum Zuordnen: ${betreff}`);
		await benachrichtige('eingang', {
			titel: 'Neue Mail zum Zuordnen',
			text: `${vonName ? `${vonName} <${von}>` : von}: ${betreff}`,
			url: appUrl('/eingang')
		});
	}
	return {
		status: 'gespeichert',
		mailId: m.id,
		zuordnung: zugeordnet ? 'automatisch' : 'offen',
		unzustellbar
	};
}

/** Statusautomatik, Markierungen und Aktivität, sobald eine Mail einer Firma im Projekt gehört. */
function nachZuordnung(mailId: number, bounce: ReturnType<typeof werteBounceAus> | null = null) {
	const db = getDb();
	const m = db.select().from(mail).where(eq(mail.id, mailId)).get();
	if (!m?.projektFirmaId) return;
	const pf = projektFirmaHolen(m.projektFirmaId);
	if (!pf) return;
	const basis = {
		projektId: pf.projektId,
		firmaId: pf.firmaId,
		projektFirmaId: pf.id,
		quelle: 'mail' as const
	};
	if (m.unzustellbar) {
		const info = bounce ?? werteBounceAus(m.text ?? '');
		db.update(projektFirma)
			.set({
				unzustellbar: { grund: info.grund, adresse: info.adresse, am: m.datum }
			})
			.where(eq(projektFirma.id, pf.id))
			.run();
		protokolliere({
			...basis,
			typ: 'unzustellbar',
			text: `Mail an ${pf.firmaName} unzustellbar${info.adresse ? ` (${info.adresse})` : ''}: ${info.grund}`
		});
		return;
	}
	if (m.automatisch) {
		protokolliere({
			...basis,
			typ: 'mail-ein',
			text: `Automatische Antwort von ${pf.firmaName}${m.rueckkehrAm ? ` (zurück ab ${m.rueckkehrAm.split('-').reverse().join('.')})` : ''}`
		});
		return;
	}
	if (!pf.letzteAntwortAm || pf.letzteAntwortAm < m.datum) {
		db.update(projektFirma)
			.set({ letzteAntwortAm: m.datum })
			.where(eq(projektFirma.id, pf.id))
			.run();
	}
	statusAutomatik(pf.id, 'antwort');
	protokolliere({ ...basis, typ: 'mail-ein', text: `Antwort von ${pf.firmaName}: ${m.betreff}` });
}

/** Ordnet eine Mail aus dem Eingang manuell einer Firma im Projekt zu. */
export function mailZuordnen(
	mailId: number,
	projektFirmaId: number,
	optionen: { absenderAlsKontakt?: boolean } = {}
) {
	const db = getDb();
	const m = db.select().from(mail).where(eq(mail.id, mailId)).get();
	if (!m || m.richtung !== 'ein') throw new Error('Mail nicht gefunden.');
	const pf = projektFirmaHolen(projektFirmaId);
	if (!pf) throw new Error('Firma im Projekt nicht gefunden.');
	db.update(mail)
		.set({
			projektId: pf.projektId,
			projektFirmaId: pf.id,
			firmaId: pf.firmaId,
			zuordnung: 'manuell'
		})
		.where(eq(mail.id, mailId))
		.run();
	if (optionen.absenderAlsKontakt && m.von && !firmenZuAdresse(m.von).includes(pf.firmaId)) {
		const name = (m.vonName ?? '').replace(/["']/g, '').trim();
		const [vorname, ...rest] = name.includes(',')
			? name
					.split(',')
					.reverse()
					.map((s) => s.trim())
			: name.split(/\s+/);
		const eingabe: KontaktEingabe = {
			anrede: 'keine',
			vorname: rest.length ? vorname : null,
			nachname: rest.length ? rest.join(' ') : vorname || null,
			email: m.von
		};
		kontaktSpeichern(pf.firmaId, eingabe);
	}
	nachZuordnung(mailId);
}

/** Mail aus dem Eingang ausblenden (bleibt gespeichert, damit sie nicht erneut auftaucht). */
export function mailIgnorieren(mailId: number) {
	getDb()
		.update(mail)
		.set({ zuordnung: 'ignoriert', gelesen: true })
		.where(and(eq(mail.id, mailId), eq(mail.richtung, 'ein')))
		.run();
}

// ---------------------------------------------------------------------------
// IMAP-Abruf
// ---------------------------------------------------------------------------

/** Frühester Zeitpunkt, ab dem Mails relevant sein können (erster Versand eines aktiven Projekts). */
export function abrufStart(): string | null {
	const zeilen = getDb()
		.select({ seit: projekt.ersterVersandAm })
		.from(projekt)
		.where(and(eq(projekt.status, 'aktiv'), isNotNull(projekt.ersterVersandAm)))
		.all();
	const werte = zeilen.map((z) => z.seit!).sort();
	return werte[0] ?? null;
}

type Kandidat = {
	uid: number;
	von: string;
	betreff: string;
	kopf: Kopfzeilen;
	eingang: Date | null;
};

/** Vorprüfung ohne Mailinhalt: Könnte die Mail zu uns gehören? */
function vielleichtRelevant(k: Kandidat, seit: string): boolean {
	if (k.eingang && k.eingang.toISOString() < mitToleranz(seit)) return false;
	if (istUnzustellbar(k.kopf, k.von, k.betreff)) return true;
	if (firmenZuAdresse(k.von).length > 0) return true;
	const refs = [...messageIds(k.kopf['in-reply-to']), ...messageIds(k.kopf['references'])];
	return zieleAusHeadern(refs).length > 0;
}

async function ordnerAbrufen(client: ImapFlow, ordner: string, seit: string) {
	const stand = getEinstellung('mail.abrufStand');
	// Nur lesend öffnen: keine Flags (Gelesen-Status) verändern
	const lock = await client.getMailboxLock(ordner, { readOnly: true });
	const ergebnis = { neu: 0, offen: 0 };
	try {
		const box = client.mailbox;
		if (!box) return ergebnis;
		const uidValidity = String(box.uidValidity);
		const alt = stand[ordner];
		let uids: number[];
		if (alt && alt.uidValidity === uidValidity) {
			const r = await client.search({ uid: `${alt.letzteUid + 1}:*` }, { uid: true });
			uids = (r || []).filter((u) => u > alt.letzteUid);
		} else {
			// Erster Abruf (oder Ordner neu aufgebaut): ab dem Tag des ersten Versands
			const r = await client.search({ since: new Date(seit.slice(0, 10)) }, { uid: true });
			uids = r || [];
		}
		if (uids.length === 0) {
			setEinstellung('mail.abrufStand', {
				...stand,
				[ordner]: {
					uidValidity,
					letzteUid: alt?.uidValidity === uidValidity ? alt.letzteUid : Math.max(0, box.uidNext - 1)
				}
			});
			return ergebnis;
		}
		const kandidaten: Kandidat[] = [];
		for await (const m of client.fetch(
			uids.join(','),
			{ uid: true, envelope: true, internalDate: true, headers: KOPF_FELDER },
			{ uid: true }
		)) {
			kandidaten.push({
				uid: m.uid,
				von: normalisiereAdresse(m.envelope?.from?.[0]?.address),
				betreff: m.envelope?.subject ?? '',
				kopf: parseKopfzeilen(m.headers),
				eingang: m.internalDate ? new Date(m.internalDate) : null
			});
		}
		let letzteUid = alt?.uidValidity === uidValidity ? alt.letzteUid : 0;
		for (const k of kandidaten.sort((a, b) => a.uid - b.uid)) {
			if (vielleichtRelevant(k, seit)) {
				try {
					const voll = await client.fetchOne(String(k.uid), { source: true }, { uid: true });
					if (voll && voll.source) {
						const r = await verarbeiteEingang(voll.source, {
							ordner,
							uid: k.uid,
							eingang: k.eingang
						});
						if (r.status === 'gespeichert') {
							ergebnis.neu++;
							if (r.zuordnung === 'offen') ergebnis.offen++;
						}
					}
				} catch (error) {
					protokolliereFehler(
						'imap',
						`Mail „${k.betreff}“ konnte nicht gelesen werden`,
						error,
						'warnung'
					);
				}
			}
			letzteUid = Math.max(letzteUid, k.uid);
			// Stand nach jeder Mail sichern, damit ein Abbruch nichts doppelt verarbeitet
			setEinstellung('mail.abrufStand', {
				...getEinstellung('mail.abrufStand'),
				[ordner]: { uidValidity, letzteUid }
			});
		}
	} finally {
		lock.release();
	}
	return ergebnis;
}

let abrufLaeuft: Promise<AbrufErgebnis> | null = null;

export type AbrufErgebnis = { neu: number; offen: number; uebersprungen?: string };

/** Ruft alle eingestellten Ordner ab. Parallele Aufrufe warten auf den laufenden Abruf. */
export function abrufen(): Promise<AbrufErgebnis> {
	abrufLaeuft ??= abrufIntern().finally(() => {
		abrufLaeuft = null;
	});
	return abrufLaeuft;
}

async function abrufIntern(): Promise<AbrufErgebnis> {
	const k = mailKonto();
	if (!imapKonfiguriert(k)) return { neu: 0, offen: 0, uebersprungen: 'nicht eingerichtet' };
	const seit = abrufStart();
	try {
		const summe = await mitImap(async (client) => {
			const s = { neu: 0, offen: 0 };
			// Ohne aktives Projekt mit Versand gibt es nichts zuzuordnen – Verbindung trotzdem prüfen
			if (!seit) return s;
			for (const ordner of k.ordner.length ? k.ordner : ['INBOX']) {
				const r = await ordnerAbrufen(client, ordner, seit);
				s.neu += r.neu;
				s.offen += r.offen;
			}
			return s;
		}, k);
		meldeErfolg('imap');
		setEinstellung('mail.letzterAbruf', new Date().toISOString());
		if (summe.neu)
			log.info('imap', `${summe.neu} neue Mail(s) übernommen, ${summe.offen} zum Zuordnen`);
		return summe;
	} catch (error) {
		meldeFehler('imap', (error as Error).message);
		protokolliereFehler('imap', 'Abruf des Postfachs fehlgeschlagen', error);
		await imapStoerungMelden();
		throw error;
	}
}

/** Mails im Eingang zum Zuordnen. */
export function eingangOffen() {
	return getDb()
		.select()
		.from(mail)
		.where(and(eq(mail.richtung, 'ein'), eq(mail.zuordnung, 'offen')))
		.orderBy(mail.datum)
		.all();
}

/** Vorschlag für die Zuordnung: Firma im Projekt der App-Mail, auf die geantwortet wurde. */
export function zuordnungsVorschlag(m: {
	inReplyTo: string | null;
	referenzen: string | null;
}): number | null {
	const ids = [...messageIds(m.inReplyTo), ...messageIds(m.referenzen)];
	return zieleAusHeadern(ids)[0]?.projektFirmaId ?? null;
}
