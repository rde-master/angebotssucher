import { redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { APP_SECRET, BASE_URL, DATA_DIR, LOG_LEVEL } from '$app/env/private';
import { requireAppSecret } from '#lib/env-parsers.js';
import { initDatabase } from '#lib/server/db/index.js';
import { SESSION_COOKIE, setSessionCookie } from '#lib/server/http.js';
import { setLogLevel } from '#lib/server/log.js';
import { setDataDir } from '#lib/server/pfade.js';
import { standardDatenAnlegen } from '#lib/server/services/stammdaten.js';
import { hatBenutzer, sitzungPruefen } from '#lib/server/services/auth.js';
import { starteHintergrundjobs } from '#lib/server/jobs/alle.js';
import { setAppSecret } from '#lib/server/geheimnis.js';
import { merkeUrsprung, setBasisUrl } from '#lib/server/basis-url.js';

export const init: ServerInit = async () => {
	if (building) return;
	setLogLevel(LOG_LEVEL);
	setAppSecret(requireAppSecret(APP_SECRET));
	setDataDir(DATA_DIR);
	setBasisUrl(BASE_URL);
	await initDatabase();
	standardDatenAnlegen();
	starteHintergrundjobs();
};

/** Pfade, die ohne Anmeldung erreichbar sind (eigene Prüfung per Token o. Ä.). */
const OEFFENTLICH = [
	/^\/health$/,
	/^\/login$/,
	/^\/einrichtung$/,
	/^\/kalender\/[^/]+\.ics$/,
	/^\/api\/v1(\/|$)/,
	/^\/mcp$/
];

const THEMES = new Set(['auto', 'light', 'dark']);

export const handle: Handle = async ({ event, resolve }) => {
	const theme = event.cookies.get('theme') ?? 'auto';
	event.locals.theme = (THEMES.has(theme) ? theme : 'auto') as App.Locals['theme'];
	event.locals.benutzer = null;

	const pfad = event.url.pathname;
	// Discovery-Abfragen (z. B. OAuth von MCP-Clients wie mcp-remote) nie auf die Loginseite
	// umleiten: ein JSON-404 sagt dem Client, dass kein OAuth nötig ist (Token kommt im Header).
	if (pfad.startsWith('/.well-known/')) {
		return new Response(JSON.stringify({ fehler: 'Nicht gefunden.' }), {
			status: 404,
			headers: { 'content-type': 'application/json', 'x-content-type-options': 'nosniff' }
		});
	}
	const oeffentlich = OEFFENTLICH.some((re) => re.test(pfad));

	if (!oeffentlich || pfad === '/login' || pfad === '/einrichtung') {
		const token = event.cookies.get(SESSION_COOKIE);
		const sitzung = sitzungPruefen(token);
		if (sitzung && token) {
			event.locals.benutzer = sitzung.benutzer;
			setSessionCookie(event.cookies, token, sitzung.laeuftAb, event.url.protocol === 'https:');
		}
	}

	if (!oeffentlich) {
		if (!hatBenutzer()) redirect(303, '/einrichtung');
		if (event.locals.benutzer) merkeUrsprung(event.url.origin);
		if (!event.locals.benutzer) {
			const ziel = pfad + event.url.search;
			redirect(303, ziel === '/' ? '/login' : `/login?ziel=${encodeURIComponent(ziel)}`);
		}
	}

	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%theme%', event.locals.theme)
	});
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'same-origin');
	if (!response.headers.has('X-Frame-Options'))
		response.headers.set('X-Frame-Options', 'SAMEORIGIN');
	return response;
};
