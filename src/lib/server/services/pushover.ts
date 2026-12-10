import { datum, euro, heute, zeit } from '#lib/format.js';
import { basisUrl } from '../basis-url';
import { entschluesseln, verschluesseln } from '../geheimnis';
import { log } from '../log';
import { faelligeAufgaben } from './aufgaben';
import { markiereHinweisGesendet, meldeErfolg, meldeFehler, dienstStatus } from './dienste';
import {
	getEinstellung,
	setEinstellung,
	type PushoverArt,
	type PushoverEinstellung
} from './einstellungen';
import { ablaufendeAngebote, erinnerungenFaellig, nachfassenFaellig } from './hinweise';
import { protokolliereFehler } from './protokoll';
import { anstehendeTermine } from './termine';

const API = 'https://api.pushover.net/1/messages.json';

export const PUSHOVER_ARTEN: { art: PushoverArt; label: string }[] = [
	{ art: 'antwort', label: 'Neue zugeordnete Antwort' },
	{ art: 'eingang', label: 'Neue Mail im Eingang zum Zuordnen' },
	{ art: 'unzustellbar', label: 'Unzustellbare Mail' },
	{ art: 'taeglich', label: 'Tägliche Zusammenfassung (Erinnerungen, Termine, Aufgaben)' },
	{ art: 'stoerung', label: 'Postfach-Abruf schlägt dauerhaft fehl' }
];

export function pushoverEinstellung(): PushoverEinstellung {
	return getEinstellung('pushover');
}

export function pushoverKonfiguriert(e = pushoverEinstellung()): boolean {
	return !!e.userKey && !!e.apiToken;
}

/** Speichert die Einstellungen; leere Schlüsselfelder behalten die bisherigen Werte. */
export function pushoverSpeichern(neu: {
	userKey?: string;
	apiToken?: string;
	arten: PushoverEinstellung['arten'];
	uhrzeit: string;
}) {
	const alt = pushoverEinstellung();
	setEinstellung('pushover', {
		userKey: neu.userKey ? verschluesseln(neu.userKey.trim()) : alt.userKey,
		apiToken: neu.apiToken ? verschluesseln(neu.apiToken.trim()) : alt.apiToken,
		arten: neu.arten,
		uhrzeit: /^\d{2}:\d{2}$/.test(neu.uhrzeit) ? neu.uhrzeit : '08:00'
	});
}

export function pushoverZuruecksetzen() {
	setEinstellung('pushover', { ...pushoverEinstellung(), userKey: '', apiToken: '' });
}

export type Nachricht = { titel: string; text: string; url?: string | null; urlTitel?: string };

/** Sendet eine Nachricht an Pushover. Wirft bei Fehlern (Antwort der API im Text). */
export async function pushoverSenden(n: Nachricht, e = pushoverEinstellung()): Promise<void> {
	if (!pushoverKonfiguriert(e)) throw new Error('Pushover ist nicht eingerichtet.');
	const body = new URLSearchParams({
		token: entschluesseln(e.apiToken),
		user: entschluesseln(e.userKey),
		title: n.titel.slice(0, 250),
		message: n.text.slice(0, 1024) || '–'
	});
	if (n.url) {
		body.set('url', n.url);
		body.set('url_title', n.urlTitel ?? 'In der App öffnen');
	}
	const antwort = await fetch(API, { method: 'POST', body, signal: AbortSignal.timeout(15_000) });
	if (!antwort.ok) {
		let meldung = `HTTP ${antwort.status}`;
		try {
			const j = (await antwort.json()) as { errors?: string[] };
			if (j.errors?.length) meldung = j.errors.join(', ');
		} catch {
			/* kein JSON */
		}
		throw new Error(`Pushover: ${meldung}`);
	}
}

/** Absolute URL in die App für Links in Nachrichten (null, wenn die Adresse unbekannt ist). */
export function appUrl(pfad: string): string | null {
	const basis = basisUrl();
	return basis ? `${basis}${pfad}` : null;
}

/**
 * Benachrichtigt, wenn die Art eingeschaltet und Pushover eingerichtet ist.
 * Fehler landen im Fehlerprotokoll und im Dienststatus, nie als Ausnahme beim Aufrufer.
 */
export async function benachrichtige(art: PushoverArt, n: Nachricht): Promise<boolean> {
	const e = pushoverEinstellung();
	if (!pushoverKonfiguriert(e) || !e.arten[art]) return false;
	try {
		await pushoverSenden(n, e);
		meldeErfolg('pushover');
		return true;
	} catch (error) {
		meldeFehler('pushover', (error as Error).message);
		protokolliereFehler('pushover', 'Pushover-Nachricht konnte nicht gesendet werden', error);
		return false;
	}
}

/** Text der täglichen Zusammenfassung (leer, wenn nichts ansteht). */
export function zusammenfassung(jetzt = new Date()): string {
	const tag = heute(jetzt);
	const zeilen: string[] = [];
	const erinnerungen = erinnerungenFaellig(undefined, tag);
	if (erinnerungen.length) {
		zeilen.push(`Erinnerungen (${erinnerungen.length}):`);
		for (const f of erinnerungen.slice(0, 8)) zeilen.push(`• ${f.firmaName} – ${f.projektTitel}`);
	}
	const nachfassen = nachfassenFaellig(undefined, jetzt);
	if (nachfassen.length) {
		zeilen.push(`Ohne Antwort, nachfassen? (${nachfassen.length}):`);
		for (const f of nachfassen.slice(0, 8))
			zeilen.push(`• ${f.firmaName} – ${f.projektTitel} (${f.tage} Tage)`);
	}
	const termine = anstehendeTermine({ ab: `${tag}T00:00`, bis: `${tag}T23:59` });
	if (termine.length) {
		zeilen.push(`Termine heute (${termine.length}):`);
		for (const t of termine.slice(0, 8))
			zeilen.push(`• ${zeit(t.beginn)} ${t.pf.firmaName}${t.ort ? `, ${t.ort}` : ''}`);
	}
	const aufgaben = faelligeAufgaben(tag);
	if (aufgaben.length) {
		zeilen.push(`Fällige Aufgaben (${aufgaben.length}):`);
		for (const a of aufgaben.slice(0, 8)) zeilen.push(`• ${a.text}`);
	}
	const ablauf = ablaufendeAngebote(undefined, undefined, tag);
	if (ablauf.length) {
		zeilen.push(`Angebote laufen ab (${ablauf.length}):`);
		for (const a of ablauf.slice(0, 8))
			zeilen.push(`• ${a.pf.firmaName}: ${euro(a.bruttoCent)} bis ${datum(a.gueltigBis)}`);
	}
	return zeilen.join('\n');
}

/** Hintergrundjob: einmal täglich ab der eingestellten Uhrzeit die Zusammenfassung senden. */
export async function taeglicheZusammenfassung(jetzt = new Date()) {
	const e = pushoverEinstellung();
	if (!pushoverKonfiguriert(e) || !e.arten.taeglich) return;
	const tag = heute(jetzt);
	if (getEinstellung('pushover.letzteZusammenfassung') === tag) return;
	const [h, m] = e.uhrzeit.split(':').map(Number);
	if (jetzt.getHours() * 60 + jetzt.getMinutes() < h * 60 + m) return;
	setEinstellung('pushover.letzteZusammenfassung', tag);
	const text = zusammenfassung(jetzt);
	if (!text) return;
	await benachrichtige('taeglich', {
		titel: `Angebotssucher – ${datum(tag)}`,
		text,
		url: appUrl('/')
	});
}

/** Einmaliger Hinweis, wenn der Postfach-Abruf länger als 3 Intervalle fehlschlägt. */
export async function imapStoerungMelden() {
	const s = dienstStatus('imap');
	if (s.fehlversuche <= 3 || s.hinweisGesendet) return;
	const gesendet = await benachrichtige('stoerung', {
		titel: 'Postfach-Abruf gestört',
		text: `Der Abruf schlägt seit ${s.fehlerSeit ? `${datum(s.fehlerSeit)} ${zeit(s.fehlerSeit)}` : 'einiger Zeit'} fehl: ${s.fehlermeldung ?? ''}`,
		url: appUrl('/einstellungen/postfach')
	});
	if (gesendet) markiereHinweisGesendet('imap');
	else log.debug('pushover', 'Hinweis zur IMAP-Störung nicht gesendet (Pushover aus)');
}
