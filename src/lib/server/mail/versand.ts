import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { ersetzeHtml, ersetzeText, type PlatzhalterWerte } from '#lib/platzhalter.js';
import { getDb } from '../db/instance';
import { datei, kontakt, mail, mailAnhang, projekt, projektFirma } from '../db/schema';
import { log } from '../log';
import { protokolliere } from '../services/aktivitaet';
import { dateiHolen, dateiLesen } from '../services/dateien';
import { meldeErfolg, meldeFehler } from '../services/dienste';
import { getEinstellung } from '../services/einstellungen';
import { protokolliereFehler } from '../services/protokoll';
import { projektFirmaHolen, rueckfrageSetzen, statusAutomatik } from '../services/projekte';
import { baueMail, neueMessageId, type Anhang } from './aufbau';
import { bereinigeEditorHtml, htmlZuText } from './html';
import { platzhalterWerte } from './werte';
import {
	gesendetOrdnerErmitteln,
	mailKonto,
	mitImap,
	smtpKonfiguriert,
	smtpTransport
} from './konto';

export type MailArt = 'anfrage' | 'nachfassen' | 'absage' | 'auftrag' | 'sonstiges' | 'antwort';

export type VersandAuftrag = {
	projektFirmaId: number;
	an: string[];
	betreff: string;
	html: string;
	anhangIds: string[];
	art: MailArt;
	inReplyTo?: string | null;
	referenzen?: string | null;
};

const MAX_VERSUCHE = 4;
const WARTEZEITEN_MIN = [1, 5, 15];

/** Fügt Signatur an (falls gewünscht) und bereinigt das HTML. */
export function mitSignatur(html: string, signatur: boolean): string {
	const sig = getEinstellung('signatur.html');
	const inhalt = bereinigeEditorHtml(html);
	return signatur && sig.trim() ? `${inhalt}<br>${bereinigeEditorHtml(sig)}` : inhalt;
}

/** Betreff und Inhalt mit Platzhaltern füllen. */
export function personalisieren(betreff: string, html: string, werte: PlatzhalterWerte) {
	return { betreff: ersetzeText(betreff, werte), html: ersetzeHtml(html, werte) };
}

export function anhaengeLaden(ids: string[]): Anhang[] {
	return ids.map((id) => {
		const d = dateiHolen(id);
		if (!d) throw new Error('Ein Anhang ist nicht mehr vorhanden.');
		return { name: d.name, mime: d.mime, inhalt: dateiLesen(id) };
	});
}

export function anhangGroesse(ids: string[]): number {
	if (ids.length === 0) return 0;
	return (
		getDb()
			.select({ s: sql<number>`coalesce(sum(${datei.groesse}), 0)` })
			.from(datei)
			.where(inArray(datei.id, ids))
			.get()?.s ?? 0
	);
}

function absender() {
	const k = mailKonto();
	const a = getEinstellung('absender');
	if (!smtpKonfiguriert(k)) {
		throw new Error('Das Postfach ist noch nicht eingerichtet (Einstellungen → Postfach).');
	}
	return { adresse: k.absenderAdresse, name: a.anzeigename || a.name || null };
}

/** Legt die Mails in die Warteschlange und startet die Verarbeitung. Gibt die Gruppen-ID zurück. */
export function inWarteschlange(auftraege: VersandAuftrag[]): string {
	const { adresse } = absender();
	const gruppe = randomUUID();
	const db = getDb();
	db.transaction(() => {
		for (const a of auftraege) {
			const pf = projektFirmaHolen(a.projektFirmaId);
			if (!pf) throw new Error('Firma im Projekt nicht gefunden.');
			if (a.an.length === 0)
				throw new Error(`Für ${pf.firmaName} ist keine Empfängeradresse angegeben.`);
			const m = db
				.insert(mail)
				.values({
					richtung: 'aus',
					projektId: pf.projektId,
					projektFirmaId: pf.id,
					firmaId: pf.firmaId,
					messageId: neueMessageId(adresse),
					inReplyTo: a.inReplyTo ?? null,
					referenzen: a.referenzen ?? null,
					von: adresse,
					an: a.an,
					betreff: a.betreff,
					html: a.html,
					text: htmlZuText(a.html),
					art: a.art,
					versandStatus: 'warteschlange',
					versandGruppe: gruppe,
					datum: new Date().toISOString()
				})
				.returning({ id: mail.id })
				.get();
			for (const dateiId of new Set(a.anhangIds)) {
				db.insert(mailAnhang).values({ mailId: m.id, dateiId }).run();
			}
		}
	});
	void verarbeiteWarteschlange();
	return gruppe;
}

export function fortschritt(gruppe: string) {
	const rows = getDb()
		.select({ status: mail.versandStatus, n: sql<number>`count(*)` })
		.from(mail)
		.where(eq(mail.versandGruppe, gruppe))
		.groupBy(mail.versandStatus)
		.all();
	const zahl = (s: string) => rows.find((r) => r.status === s)?.n ?? 0;
	const gesamt = rows.reduce((a, r) => a + r.n, 0);
	return {
		gesamt,
		gesendet: zahl('gesendet'),
		fehler: zahl('fehler'),
		offen: zahl('warteschlange') + zahl('sendet')
	};
}

/** Ausstehende und fehlgeschlagene Mails (für Anzeige und erneutes Senden). */
export function warteschlange(projektId?: number) {
	return getDb()
		.select({
			id: mail.id,
			an: mail.an,
			betreff: mail.betreff,
			versandStatus: mail.versandStatus,
			versuche: mail.versuche,
			fehler: mail.fehler,
			naechsterVersuchAm: mail.naechsterVersuchAm,
			projektId: mail.projektId,
			projektFirmaId: mail.projektFirmaId,
			versandGruppe: mail.versandGruppe
		})
		.from(mail)
		.where(
			and(
				eq(mail.richtung, 'aus'),
				inArray(mail.versandStatus, ['warteschlange', 'sendet', 'fehler']),
				projektId ? eq(mail.projektId, projektId) : undefined
			)
		)
		.orderBy(asc(mail.id))
		.all();
}

export function erneutSenden(mailId: number) {
	getDb()
		.update(mail)
		.set({ versandStatus: 'warteschlange', versuche: 0, naechsterVersuchAm: null, fehler: null })
		.where(and(eq(mail.id, mailId), eq(mail.richtung, 'aus')))
		.run();
	void verarbeiteWarteschlange();
}

export function versandAbbrechen(mailId: number) {
	getDb()
		.delete(mail)
		.where(and(eq(mail.id, mailId), inArray(mail.versandStatus, ['warteschlange', 'fehler'])))
		.run();
}

/** Kontakt der Firma mit dieser Adresse (für die Anrede in Antworten). */
export function kontaktZuAdresse(firmaId: number | null, adresse: string): number | null {
	if (!firmaId || !adresse) return null;
	return (
		getDb()
			.select({ id: kontakt.id })
			.from(kontakt)
			.where(and(eq(kontakt.firmaId, firmaId), eq(kontakt.email, adresse.toLowerCase())))
			.get()?.id ?? null
	);
}

/**
 * Antwort auf eine Mail einer Firma (Platzhalter werden ersetzt): setzt In-Reply-To/References, damit die Antwort im
 * Mailprogramm der Firma im selben Gesprächsverlauf erscheint. Entfernt „Rückfrage offen“.
 */
export function antwortSenden(e: {
	mailId: number;
	an: string[];
	betreff: string;
	html: string;
	anhangIds: string[];
	signatur: boolean;
}): string {
	const orig = getDb().select().from(mail).where(eq(mail.id, e.mailId)).get();
	if (!orig) throw new Error('Die ursprüngliche Mail wurde nicht gefunden.');
	if (!orig.projektFirmaId) {
		throw new Error('Bitte die Mail zuerst einer Firma im Projekt zuordnen.');
	}
	const referenzen = [...new Set([...(orig.referenzen ?? '').split(/\s+/), orig.messageId])]
		.filter(Boolean)
		.join(' ');
	const p = personalisieren(
		e.betreff,
		mitSignatur(e.html, e.signatur),
		platzhalterWerte(orig.projektFirmaId, kontaktZuAdresse(orig.firmaId, orig.von))
	);
	return inWarteschlange([
		{
			projektFirmaId: orig.projektFirmaId,
			an: e.an,
			betreff: p.betreff,
			html: p.html,
			anhangIds: e.anhangIds,
			art: 'antwort',
			inReplyTo: orig.messageId,
			referenzen
		}
	]);
}

/**
 * Sendet eine (unzustellbare) Mail erneut an eine andere Adresse – gleicher Inhalt, gleiche Anhänge.
 * Die Markierung „Unzustellbar“ der Firma im Projekt wird entfernt.
 */
export function erneutAnAdresse(mailId: number, an: string[]): string {
	const db = getDb();
	const orig = db.select().from(mail).where(eq(mail.id, mailId)).get();
	if (!orig || orig.richtung !== 'aus' || !orig.projektFirmaId) {
		throw new Error('Die ursprüngliche Mail wurde nicht gefunden.');
	}
	const anhangIds = db
		.select({ id: mailAnhang.dateiId })
		.from(mailAnhang)
		.where(eq(mailAnhang.mailId, mailId))
		.all()
		.map((a) => a.id);
	const gruppe = inWarteschlange([
		{
			projektFirmaId: orig.projektFirmaId,
			an,
			betreff: orig.betreff,
			html: orig.html ?? '',
			anhangIds,
			art: orig.art ?? 'sonstiges',
			inReplyTo: orig.inReplyTo,
			referenzen: orig.referenzen
		}
	]);
	db.update(projektFirma)
		.set({ unzustellbar: null })
		.where(eq(projektFirma.id, orig.projektFirmaId))
		.run();
	return gruppe;
}

let laeuft = false;
const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));

function naechsteFaellige() {
	const jetzt = new Date().toISOString();
	return getDb()
		.select()
		.from(mail)
		.where(
			and(
				eq(mail.versandStatus, 'warteschlange'),
				or(isNull(mail.naechsterVersuchAm), lte(mail.naechsterVersuchAm, jetzt))
			)
		)
		.orderBy(asc(mail.id))
		.get();
}

/** Verarbeitet die Warteschlange nacheinander mit Versandpause. */
export async function verarbeiteWarteschlange(): Promise<void> {
	if (laeuft) return;
	laeuft = true;
	try {
		// Hängengebliebene Mails (Absturz während des Sendens) wieder einreihen
		getDb()
			.update(mail)
			.set({ versandStatus: 'warteschlange' })
			.where(eq(mail.versandStatus, 'sendet'))
			.run();
		let erste = true;
		for (;;) {
			const m = naechsteFaellige();
			if (!m) break;
			if (!erste) await warte(getEinstellung('mail.versandPauseSekunden') * 1000);
			erste = false;
			await sendeEine(m.id);
		}
	} finally {
		laeuft = false;
	}
}

async function sendeEine(mailId: number) {
	const db = getDb();
	const m = db.select().from(mail).where(eq(mail.id, mailId)).get();
	if (!m || m.versandStatus !== 'warteschlange') return;
	db.update(mail).set({ versandStatus: 'sendet' }).where(eq(mail.id, mailId)).run();
	const anhangIds = db
		.select({ id: mailAnhang.dateiId })
		.from(mailAnhang)
		.where(eq(mailAnhang.mailId, mailId))
		.all()
		.map((a) => a.id);
	try {
		const { adresse, name } = absender();
		const roh = await baueMail({
			vonAdresse: adresse,
			vonName: name,
			an: m.an,
			betreff: m.betreff,
			html: m.html ?? '',
			anhaenge: anhaengeLaden(anhangIds),
			messageId: m.messageId,
			inReplyTo: m.inReplyTo,
			referenzen: m.referenzen
		});
		await smtpTransport().sendMail({ envelope: { from: adresse, to: m.an }, raw: roh });
		meldeErfolg('smtp');
		const jetzt = new Date().toISOString();
		db.update(mail)
			.set({ versandStatus: 'gesendet', datum: jetzt, fehler: null, versuche: m.versuche + 1 })
			.where(eq(mail.id, mailId))
			.run();
		nachVersand(m.id);
		await imGesendetAblegen(roh);
	} catch (error) {
		const versuche = m.versuche + 1;
		const meldung = (error as Error).message;
		meldeFehler('smtp', meldung);
		const endgueltig = versuche >= MAX_VERSUCHE;
		const warteMin = WARTEZEITEN_MIN[Math.min(versuche - 1, WARTEZEITEN_MIN.length - 1)];
		db.update(mail)
			.set({
				versandStatus: endgueltig ? 'fehler' : 'warteschlange',
				versuche,
				fehler: meldung,
				naechsterVersuchAm: endgueltig
					? null
					: new Date(Date.now() + warteMin * 60_000).toISOString()
			})
			.where(eq(mail.id, mailId))
			.run();
		protokolliereFehler(
			'smtp',
			`Versand an ${m.an.join(', ')} fehlgeschlagen (Versuch ${versuche}${endgueltig ? ', aufgegeben' : `, neuer Versuch in ${warteMin} Min.`})`,
			error
		);
	}
}

/** Statusautomatik, Zeitstempel und Aktivität nach erfolgreichem Versand. */
function nachVersand(mailId: number) {
	const db = getDb();
	const m = db.select().from(mail).where(eq(mail.id, mailId)).get();
	if (!m?.projektFirmaId) return;
	const pf = projektFirmaHolen(m.projektFirmaId);
	if (!pf) return;
	const jetzt = new Date().toISOString();
	if (m.art === 'anfrage' || m.art === 'nachfassen') {
		if (!pf.angefragtAm) {
			db.update(projektFirma).set({ angefragtAm: jetzt }).where(eq(projektFirma.id, pf.id)).run();
		}
		db.update(projekt)
			.set({ ersterVersandAm: jetzt })
			.where(and(eq(projekt.id, pf.projektId), isNull(projekt.ersterVersandAm)))
			.run();
		statusAutomatik(pf.id, 'angefragt');
	}
	if (m.art === 'antwort' && pf.rueckfrageOffen) rueckfrageSetzen(pf.id, false);
	const label: Record<string, string> = {
		anfrage: 'Anfrage',
		nachfassen: 'Nachfassmail',
		absage: 'Absage',
		auftrag: 'Auftrag',
		antwort: 'Antwort',
		sonstiges: 'Mail'
	};
	protokolliere({
		typ: 'mail-aus',
		text: `${label[m.art ?? 'sonstiges']} an ${pf.firmaName} gesendet: ${m.betreff}`,
		projektId: pf.projektId,
		firmaId: pf.firmaId,
		projektFirmaId: pf.id,
		quelle: 'ui'
	});
}

/** Legt eine gesendete Mail per IMAP-APPEND im „Gesendet“-Ordner ab (falls eingestellt). */
async function imGesendetAblegen(roh: Buffer) {
	const k = mailKonto();
	if (!k.gesendetAblegen || !k.imap.host) return;
	try {
		await mitImap(async (client) => {
			const ordner = await gesendetOrdnerErmitteln(client, k);
			if (!ordner)
				throw new Error('Kein „Gesendet“-Ordner gefunden. Bitte in den Einstellungen festlegen.');
			await client.append(ordner, roh, ['\\Seen']);
		}, k);
	} catch (error) {
		protokolliereFehler(
			'imap',
			'Gesendete Mail konnte nicht im „Gesendet“-Ordner abgelegt werden',
			error,
			'warnung'
		);
	}
}

/** Testversand an die eigene Adresse: kein Status, kein Verlauf. */
export async function testversand(betreff: string, html: string, anhangIds: string[]) {
	const { adresse, name } = absender();
	const roh = await baueMail({
		vonAdresse: adresse,
		vonName: name,
		an: [adresse],
		betreff: `[TEST] ${betreff}`,
		html,
		anhaenge: anhaengeLaden(anhangIds),
		messageId: neueMessageId(adresse)
	});
	try {
		await smtpTransport().sendMail({ envelope: { from: adresse, to: [adresse] }, raw: roh });
		meldeErfolg('smtp');
	} catch (error) {
		meldeFehler('smtp', (error as Error).message);
		protokolliereFehler('smtp', 'Testversand fehlgeschlagen', error);
		throw error;
	}
	log.info('versand', `Testversand an ${adresse}`);
	return adresse;
}
