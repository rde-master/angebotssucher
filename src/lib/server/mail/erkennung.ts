/**
 * Reine Hilfsfunktionen zur Erkennung eingehender Mails (ohne DB/IMAP), gut testbar.
 */

export type Kopfzeilen = Record<string, string>;

/** Zerlegt einen Header-Block (RFC 5322) in Name → Wert (Namen klein, mehrfache mit „, “ verbunden). */
export function parseKopfzeilen(roh: string | Buffer | undefined | null): Kopfzeilen {
	if (!roh) return {};
	const text = (typeof roh === 'string' ? roh : roh.toString('utf8')).replace(/\r?\n[ \t]+/g, ' ');
	const ergebnis: Kopfzeilen = {};
	for (const zeile of text.split(/\r?\n/)) {
		const i = zeile.indexOf(':');
		if (i <= 0) continue;
		const name = zeile.slice(0, i).trim().toLowerCase();
		const wert = zeile.slice(i + 1).trim();
		ergebnis[name] = ergebnis[name] ? `${ergebnis[name]}, ${wert}` : wert;
	}
	return ergebnis;
}

/** Alle Message-IDs (`<…>`) aus einem Headerwert oder Text. */
export function messageIds(wert: string | null | undefined): string[] {
	if (!wert) return [];
	return [...new Set(wert.match(/<[^<>\s]+@[^<>\s]+>/g) ?? [])];
}

export function normalisiereAdresse(adresse: string | null | undefined): string {
	return (adresse ?? '').trim().toLowerCase();
}

const AUTO_BETREFF =
	/(abwesenheit|out of (the )?office|automatische antwort|automatic reply|auto(matic)?[- ]?reply|autoreply|urlaub|nicht im büro|abwesend|ooo\b|vacation|auto[- ]?response|eingangsbestätigung|empfangsbestätigung)/i;

/** Abwesenheitsnotiz bzw. automatische Antwort? */
export function istAutomatischeAntwort(k: Kopfzeilen, betreff: string): boolean {
	const auto = (k['auto-submitted'] ?? '').toLowerCase();
	if (auto && auto !== 'no') return true;
	if (k['x-autoreply'] || k['x-autorespond'] || k['x-autoresponder']) return true;
	if (/auto_reply|auto-reply/i.test(k['precedence'] ?? '')) return true;
	if (/^(oof|autoreply)/i.test(k['x-auto-response-suppress'] ?? '') && AUTO_BETREFF.test(betreff))
		return true;
	return AUTO_BETREFF.test(betreff);
}

const MONATE: Record<string, number> = {
	januar: 1,
	jan: 1,
	februar: 2,
	feb: 2,
	märz: 3,
	maerz: 3,
	mär: 3,
	april: 4,
	apr: 4,
	mai: 5,
	juni: 6,
	jun: 6,
	juli: 7,
	jul: 7,
	august: 8,
	aug: 8,
	september: 9,
	sep: 9,
	sept: 9,
	oktober: 10,
	okt: 10,
	november: 11,
	nov: 11,
	dezember: 12,
	dez: 12
};

function isoDatum(j: number, m: number, t: number): string | null {
	if (m < 1 || m > 12 || t < 1 || t > 31) return null;
	const d = new Date(Date.UTC(j, m - 1, t));
	if (d.getUTCMonth() !== m - 1) return null;
	return d.toISOString().slice(0, 10);
}

/**
 * Sucht ein Rückkehrdatum in einer Abwesenheitsnotiz, z. B. „bis zum 15.01.2027“,
 * „ab dem 3. Februar wieder erreichbar“. Ohne Jahr wird das nächstliegende zukünftige Datum
 * relativ zu `bezug` genommen. Gibt `YYYY-MM-DD` oder null zurück.
 */
export function rueckkehrDatum(text: string, bezug = new Date()): string | null {
	const t = text.replace(/\s+/g, ' ');
	const schluessel =
		/(bis (einschließlich |einschl\. |zum |inkl\. )?|ab (dem )?|zurück (am|ab)? ?|wieder (am|ab)? ?|until |returning (on )?|back (on )?)/gi;
	const kandidaten: string[] = [];
	for (const m of t.matchAll(schluessel)) {
		const rest = t.slice(m.index + m[0].length, m.index + m[0].length + 40);
		const numerisch = /^(?:\w+, )?(\d{1,2})\.\s?(\d{1,2})\.(\d{2,4})?/.exec(rest);
		const wort = /^(?:\w+, )?(\d{1,2})\.\s?([a-zäöü]{3,9})\.?\s?(\d{4})?/i.exec(rest);
		let tag: number | null = null;
		let monat: number | null = null;
		let jahr: number | null = null;
		if (numerisch) {
			tag = Number(numerisch[1]);
			monat = Number(numerisch[2]);
			jahr = numerisch[3] ? Number(numerisch[3]) : null;
		} else if (wort && MONATE[wort[2].toLowerCase()]) {
			tag = Number(wort[1]);
			monat = MONATE[wort[2].toLowerCase()];
			jahr = wort[3] ? Number(wort[3]) : null;
		}
		if (tag === null || monat === null) continue;
		if (jahr !== null && jahr < 100) jahr += 2000;
		if (jahr === null) {
			jahr = bezug.getFullYear();
			const probe = isoDatum(jahr, monat, tag);
			if (probe && probe < bezug.toISOString().slice(0, 10)) jahr++;
		}
		const iso = isoDatum(jahr, monat, tag);
		if (iso) kandidaten.push(iso);
	}
	return kandidaten[0] ?? null;
}

/** Unzustellbarkeitsnachricht (Bounce/DSN)? */
export function istUnzustellbar(k: Kopfzeilen, von: string, betreff: string): boolean {
	const ct = (k['content-type'] ?? '').toLowerCase();
	if (ct.includes('multipart/report') && ct.includes('delivery-status')) return true;
	const absender = normalisiereAdresse(von);
	if (/^(mailer-daemon|postmaster|mail-daemon)@/.test(absender)) return true;
	return /(undeliverable|unzustellbar|delivery status notification \(failure\)|returned mail|mail delivery failed|nicht zugestellt|zustellung fehlgeschlagen)/i.test(
		betreff
	);
}

export type BounceInfo = { adresse: string | null; grund: string; messageIds: string[] };

/**
 * Wertet eine Unzustellbarkeitsnachricht aus: betroffene Adresse, Grund und die enthaltenen
 * Message-IDs (zum Finden der Original-Mail).
 */
export function werteBounceAus(text: string): BounceInfo {
	const adresse =
		/Final-Recipient:\s*rfc822;\s*<?([^\s>]+@[^\s>]+)>?/i.exec(text)?.[1] ??
		/Original-Recipient:\s*rfc822;\s*<?([^\s>]+@[^\s>]+)>?/i.exec(text)?.[1] ??
		/<([^\s<>]+@[^\s<>]+)>[:\s]/.exec(text)?.[1] ??
		null;
	const diagnose = /Diagnostic-Code:\s*[^;]*;\s*(.+)/i.exec(text)?.[1]?.trim();
	const status = /^Status:\s*([0-9.]+)/im.exec(text)?.[1];
	let grund = diagnose ?? '';
	if (!grund) {
		const zeile = text
			.split(/\r?\n/)
			.map((z) => z.trim())
			.find((z) =>
				/(user unknown|does not exist|unknown user|mailbox (unavailable|full)|no such user|recipient address rejected|existiert nicht|nicht zustellbar|rejected|unbekannt)/i.test(
					z
				)
			);
		grund = zeile ?? 'Die Mail konnte nicht zugestellt werden.';
	}
	if (status && !grund.includes(status)) grund = `${grund} (Status ${status})`;
	const ids = [
		...messageIds(/^Message-ID:.*$/gim.exec(text)?.[0] ?? ''),
		...messageIds(text.match(/^(?:Original-)?Message-ID:.*$/gim)?.join(' ') ?? '')
	];
	return {
		adresse: adresse ? normalisiereAdresse(adresse) : null,
		grund: grund.slice(0, 300),
		messageIds: [...new Set(ids.length ? ids : messageIds(text))]
	};
}

/** „AW: “ vor den Betreff setzen (ohne Dopplungen). */
export function antwortBetreff(betreff: string): string {
	const ohne = betreff.replace(/^((re|aw|antw|wg|fw|fwd)\s*(\[\d+\])?:\s*)+/i, '').trim();
	return `AW: ${ohne}`;
}
