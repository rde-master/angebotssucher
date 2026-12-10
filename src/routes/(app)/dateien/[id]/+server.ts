import { error } from '@sveltejs/kit';
import { dateiHolen, dateiLesen } from '#lib/server/services/dateien.js';
import type { RequestHandler } from './$types';

const INLINE = new Set([
	'application/pdf',
	'image/png',
	'image/jpeg',
	'image/gif',
	'image/webp',
	'text/plain'
]);

/** Liefert eine gespeicherte Datei aus (nur angemeldet, siehe hooks). */
export const GET: RequestHandler = ({ params, url }) => {
	if (!/^[0-9a-f-]{36}$/.test(params.id)) error(404, 'Datei nicht gefunden');
	const d = dateiHolen(params.id);
	if (!d) error(404, 'Datei nicht gefunden');
	const inline = INLINE.has(d.mime) && url.searchParams.get('download') !== '1';
	const name = encodeURIComponent(d.name);
	return new Response(new Uint8Array(dateiLesen(d.id)), {
		headers: {
			'content-type': d.mime,
			'content-length': String(d.groesse),
			'content-disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${name}`,
			// Dateien aus Mails nie als aktive Inhalte ausführen
			'content-security-policy':
				"sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
			'x-content-type-options': 'nosniff',
			'cache-control': 'private, max-age=3600'
		}
	});
};
