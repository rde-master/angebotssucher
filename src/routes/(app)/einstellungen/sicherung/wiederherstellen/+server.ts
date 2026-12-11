import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { json } from '@sveltejs/kit';
import { initDatabase, MIGRATIONS_FOLDER } from '#lib/server/db/index.js';
import { pfade } from '#lib/server/pfade.js';
import { SicherungsFehler, wiederherstellen } from '#lib/server/services/sicherung.js';
import type { RequestHandler } from './$types';

/**
 * Nimmt ein Backup-ZIP als Request-Body (application/zip) entgegen und stellt es wieder her.
 * Schutz: angemeldet (Hooks), gleicher Ursprung und ausdrückliche Bestätigung im Header.
 */
export const POST: RequestHandler = async ({ request, url }) => {
	if (request.headers.get('origin') !== url.origin) {
		return json({ fehler: 'Ungültiger Ursprung.' }, { status: 403 });
	}
	if (request.headers.get('x-bestaetigung') !== 'WIEDERHERSTELLEN') {
		return json({ fehler: 'Bestätigung fehlt.' }, { status: 400 });
	}
	if (!request.body) return json({ fehler: 'Keine Datei empfangen.' }, { status: 400 });

	fs.mkdirSync(pfade.sicherungen(), { recursive: true });
	const tmp = path.join(pfade.sicherungen(), `tmp-upload-${Date.now()}.zip`);
	try {
		await pipeline(
			Readable.fromWeb(request.body as import('node:stream/web').ReadableStream),
			fs.createWriteStream(tmp)
		);
		const manifest = await wiederherstellen(tmp, {
			migrationsFolder: MIGRATIONS_FOLDER,
			oeffneDb: initDatabase
		});
		return json({ ok: true, version: manifest.version, erstelltAm: manifest.erstelltAm });
	} catch (e) {
		if (e instanceof SicherungsFehler) return json({ fehler: e.message }, { status: 400 });
		throw e;
	} finally {
		fs.rmSync(tmp, { force: true });
	}
};
