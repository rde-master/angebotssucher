import { json } from '@sveltejs/kit';
import { getDb } from '#lib/server/db/instance.js';
import type { RequestHandler } from './$types';

/** Healthcheck für Docker und Reverse Proxy. Ohne Anmeldung erreichbar. */
export const GET: RequestHandler = () => {
	try {
		getDb().$client.prepare('SELECT 1').get();
		return json(
			{ status: 'ok', version: __APP_VERSION__ },
			{ headers: { 'cache-control': 'no-store' } }
		);
	} catch (error) {
		console.error('[health] Datenbank nicht erreichbar', error);
		return json(
			{ status: 'error', version: __APP_VERSION__ },
			{ status: 503, headers: { 'cache-control': 'no-store' } }
		);
	}
};
