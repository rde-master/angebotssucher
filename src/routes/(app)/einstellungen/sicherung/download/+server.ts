import fs from 'node:fs';
import { Readable } from 'node:stream';
import { backupErstellen } from '#lib/server/services/sicherung.js';
import type { RequestHandler } from './$types';

/** Erstellt ein Backup-ZIP und liefert es aus; die temporäre Datei wird danach gelöscht. */
export const GET: RequestHandler = async () => {
	const b = await backupErstellen(__APP_VERSION__);
	const groesse = fs.statSync(b.pfad).size;
	const strom = fs.createReadStream(b.pfad);
	const aufraeumen = () => fs.rmSync(b.pfad, { force: true });
	strom.on('close', aufraeumen);
	strom.on('error', aufraeumen);
	return new Response(Readable.toWeb(strom) as ReadableStream, {
		headers: {
			'content-type': 'application/zip',
			'content-length': String(groesse),
			'content-disposition': `attachment; filename="${b.dateiname}"`,
			'cache-control': 'no-store'
		}
	});
};
