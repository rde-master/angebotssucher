import { timingSafeEqual } from 'node:crypto';
import { plusTage } from '#lib/format.js';
import { randomToken, sha256 } from '../crypto';
import { aufgabenMitDatum } from './aufgaben';
import { getEinstellung, setEinstellung } from './einstellungen';
import { angeboteMitDatum, antwortfristen, erinnerungenAlle } from './hinweise';
import { anstehendeTermine, terminArtLabel } from './termine';
import { euro } from '#lib/format.js';

/** Erzeugt einen neuen geheimen Token (der alte wird ungültig) und gibt ihn einmalig zurück. */
export function kalenderTokenErzeugen(): string {
	const token = randomToken(32);
	setEinstellung('kalender.tokenHash', sha256(token));
	return token;
}

export function kalenderAbschalten() {
	setEinstellung('kalender.tokenHash', '');
}

export function kalenderAktiv(): boolean {
	return !!getEinstellung('kalender.tokenHash');
}

export function kalenderTokenPruefen(token: string): boolean {
	const hash = getEinstellung('kalender.tokenHash');
	if (!hash || !/^[A-Za-z0-9_-]{20,}$/.test(token)) return false;
	const a = Buffer.from(sha256(token));
	const b = Buffer.from(hash);
	return a.length === b.length && timingSafeEqual(a, b);
}

// ---------------------------------------------------------------------------
// iCalendar (RFC 5545)
// ---------------------------------------------------------------------------

function escText(s: string): string {
	return s
		.replace(/\\/g, '\\\\')
		.replace(/;/g, '\\;')
		.replace(/,/g, '\\,')
		.replace(/\r?\n/g, '\\n');
}

/** Zeilen auf 75 Oktette falten. */
function falten(zeile: string): string {
	const bytes = Buffer.from(zeile, 'utf8');
	if (bytes.length <= 75) return zeile;
	const teile: string[] = [];
	let rest = zeile;
	let erste = true;
	while (rest.length) {
		const max = erste ? 75 : 74;
		let n = Math.min(rest.length, max);
		while (Buffer.byteLength(rest.slice(0, n), 'utf8') > max) n--;
		teile.push((erste ? '' : ' ') + rest.slice(0, n));
		rest = rest.slice(n);
		erste = false;
	}
	return teile.join('\r\n');
}

const tagWert = (iso: string) => iso.slice(0, 10).replace(/-/g, '');
/** Lokale Zeit (Zeitzone TZ des Servers) → UTC im iCalendar-Format. */
function utcWert(lokal: string | Date): string {
	const d = typeof lokal === 'string' ? new Date(lokal) : lokal;
	return d
		.toISOString()
		.replace(/[-:]/g, '')
		.replace(/\.\d{3}/, '');
}

type Ereignis = {
	uid: string;
	titel: string;
	beschreibung?: string;
	ort?: string | null;
	url?: string | null;
	ganztag?: string;
	beginn?: string;
	ende?: string;
};

function vevent(e: Ereignis, stempel: string): string[] {
	const z = ['BEGIN:VEVENT', `UID:${e.uid}@angebotssucher`, `DTSTAMP:${stempel}`];
	if (e.ganztag) {
		z.push(`DTSTART;VALUE=DATE:${tagWert(e.ganztag)}`);
		z.push(`DTEND;VALUE=DATE:${tagWert(plusTage(e.ganztag, 1))}`);
		z.push('TRANSP:TRANSPARENT');
	} else {
		z.push(`DTSTART:${utcWert(e.beginn!)}`);
		z.push(`DTEND:${utcWert(e.ende!)}`);
	}
	z.push(`SUMMARY:${escText(e.titel)}`);
	if (e.beschreibung || e.url)
		z.push(`DESCRIPTION:${escText([e.beschreibung, e.url].filter(Boolean).join('\n\n'))}`);
	if (e.ort) z.push(`LOCATION:${escText(e.ort)}`);
	if (e.url) z.push(`URL:${e.url}`);
	z.push('END:VEVENT');
	return z;
}

/**
 * Kalender-Feed: Termine, Antwortfristen, Erinnerungen, Ablaufdaten von Angeboten und fällige
 * Aufgaben aktiver Projekte. Jeder Eintrag verlinkt zurück in die App.
 */
export function kalenderFeed(basisUrl: string, jetzt = new Date()): string {
	const basis = basisUrl.replace(/\/$/, '');
	const pfUrl = (projektId: number, pfId: number) =>
		`${basis}/projekte/${projektId}/firmen/${pfId}`;
	const ereignisse: Ereignis[] = [];
	const ab = `${plusTage(jetzt.toISOString().slice(0, 10), -90)}T00:00`;

	for (const t of anstehendeTermine({ ab })) {
		const beginn = new Date(t.beginn);
		ereignisse.push({
			uid: `termin-${t.id}`,
			titel: `${terminArtLabel(t.art)}: ${t.pf.firmaName}`,
			beschreibung: [t.pf.projektTitel, t.notiz].filter(Boolean).join('\n'),
			ort: t.ort,
			url: pfUrl(t.pf.projektId, t.pf.id),
			beginn: t.beginn,
			ende: new Date(beginn.getTime() + (t.dauerMinuten ?? 60) * 60_000).toISOString()
		});
	}
	for (const p of antwortfristen()) {
		ereignisse.push({
			uid: `frist-${p.id}`,
			titel: `Antwortfrist: ${p.titel}`,
			url: `${basis}/projekte/${p.id}`,
			ganztag: p.antwortfrist
		});
	}
	for (const f of erinnerungenAlle()) {
		ereignisse.push({
			uid: `erinnerung-${f.id}`,
			titel: `Erinnerung: ${f.firmaName}`,
			beschreibung: f.projektTitel,
			url: pfUrl(f.projektId, f.id),
			ganztag: f.erinnerungAm!
		});
	}
	for (const a of angeboteMitDatum()) {
		ereignisse.push({
			uid: `angebot-${a.angebotId}`,
			titel: `Angebot läuft ab: ${a.pf.firmaName}`,
			beschreibung: `${a.pf.projektTitel}\n${a.bezeichnung}: ${euro(a.bruttoCent)}`,
			url: pfUrl(a.pf.projektId, a.pf.id),
			ganztag: a.gueltigBis
		});
	}
	for (const a of aufgabenMitDatum()) {
		ereignisse.push({
			uid: `aufgabe-${a.id}`,
			titel: `Aufgabe: ${a.text}`,
			beschreibung: a.projektTitel,
			url: `${basis}/projekte/${a.projektId}`,
			ganztag: a.faelligAm!
		});
	}

	const stempel = utcWert(jetzt);
	const zeilen = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//Angebotssucher//DE',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'X-WR-CALNAME:Angebotssucher',
		'X-PUBLISHED-TTL:PT1H',
		'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
		...ereignisse.flatMap((e) => vevent(e, stempel)),
		'END:VCALENDAR'
	];
	return zeilen.map(falten).join('\r\n') + '\r\n';
}
