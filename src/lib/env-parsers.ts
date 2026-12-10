/**
 * Prüf- und Umwandlungsfunktionen für Umgebungsvariablen.
 * Werden in `src/env.ts` verwendet und sind separat testbar.
 */

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

/**
 * Prüft APP_SECRET, falls gesetzt. Dass der Wert vorhanden ist, wird erst beim Start
 * erzwungen (`requireAppSecret`), weil SvelteKit die Variablen auch beim Build auswertet.
 */
export function parseAppSecret(value: string | undefined): string | undefined {
	if (value === undefined || value.trim() === '') return undefined;
	if (value.length < 32) {
		throw new Error('APP_SECRET ist zu kurz (mindestens 32 Zeichen).');
	}
	return value;
}

export function requireAppSecret(value: string | undefined): string {
	if (!value) {
		throw new Error(
			'APP_SECRET ist nicht gesetzt. Bitte einen zufälligen Wert mit mind. 32 Zeichen setzen (z. B. `openssl rand -hex 32`).'
		);
	}
	return value;
}

export function parsePort(value: string | undefined): number {
	if (value === undefined || value === '') return 3000;
	const port = Number(value);
	if (!Number.isInteger(port) || port < 1 || port > 65535) {
		throw new Error(`PORT ist ungültig: ${value}`);
	}
	return port;
}

export function parseDataDir(value: string | undefined): string {
	return value && value.trim() !== '' ? value.trim() : '/data';
}

export function parseBaseUrl(value: string | undefined): string | undefined {
	if (value === undefined || value.trim() === '') return undefined;
	let url: URL;
	try {
		url = new URL(value.trim());
	} catch {
		throw new Error(`BASE_URL ist keine gültige URL: ${value}`);
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new Error('BASE_URL muss mit http:// oder https:// beginnen.');
	}
	return url.origin + url.pathname.replace(/\/+$/, '');
}

export function parseLogLevel(value: string | undefined): LogLevel {
	if (value === undefined || value === '') return 'info';
	const level = value.toLowerCase();
	if (!(LOG_LEVELS as readonly string[]).includes(level)) {
		throw new Error(`LOG_LEVEL ist ungültig: ${value} (erlaubt: ${LOG_LEVELS.join(', ')})`);
	}
	return level as LogLevel;
}
