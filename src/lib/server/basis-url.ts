/**
 * Öffentliche Basis-URL der App für Links außerhalb des Browsers (Pushover, Kalender, MCP).
 * Vorrang hat BASE_URL; sonst wird der Ursprung der letzten Anfrage gemerkt.
 */
let konfiguriert: string | null = null;
let zuletzt: string | null = null;

export function setBasisUrl(url: string | null | undefined) {
	konfiguriert = url ? url.replace(/\/$/, '') : null;
}

export function merkeUrsprung(origin: string) {
	zuletzt = origin;
}

export function basisUrl(): string | null {
	return konfiguriert ?? zuletzt;
}
