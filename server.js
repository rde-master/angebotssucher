// Startpunkt der App im Container: setzt sinnvolle Standards für adapter-node
// und lädt danach den gebauten SvelteKit-Server.

const env = process.env;

// BASE_URL (dokumentiert) dient als ORIGIN für adapter-node (CSRF-Prüfung, absolute URLs).
if (!env.ORIGIN && env.BASE_URL) env.ORIGIN = env.BASE_URL.replace(/\/+$/, '');

// Hinter Nginx Proxy Manager: Protokoll und Host aus den Weiterleitungs-Headern übernehmen,
// falls keine feste Adresse gesetzt ist.
if (!env.ORIGIN) {
	env.PROTOCOL_HEADER ??= 'x-forwarded-proto';
	env.HOST_HEADER ??= 'x-forwarded-host';
}

// Anhänge und Backups können groß sein (Standard von adapter-node: 512 KB).
env.BODY_SIZE_LIMIT ??= '200M';

await import('./build/index.js');
