import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { sha256 } from '../crypto';
import { getDb } from '../db/instance';
import { datei } from '../db/schema';
import { pfade } from '../pfade';

export type Datei = typeof datei.$inferSelect;

/** Erlaubte Dateitypen für Uploads (Endung → MIME). */
export const ERLAUBTE_TYPEN: Record<string, string> = {
	pdf: 'application/pdf',
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	webp: 'image/webp',
	heic: 'image/heic',
	txt: 'text/plain',
	csv: 'text/csv',
	doc: 'application/msword',
	docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	xls: 'application/vnd.ms-excel',
	xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	odt: 'application/vnd.oasis.opendocument.text',
	ods: 'application/vnd.oasis.opendocument.spreadsheet',
	dwg: 'application/acad',
	dxf: 'image/vnd.dxf',
	zip: 'application/zip',
	eml: 'message/rfc822',
	ics: 'text/calendar'
};

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** Dateiname ohne Pfadanteile und Steuerzeichen. */
export function sichererDateiname(name: string): string {
	const basis = name.split(/[\\/]/).pop() ?? 'datei';
	// eslint-disable-next-line no-control-regex
	const sauber = basis.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '_').trim();
	return (sauber || 'datei').slice(0, 200);
}

export function endung(name: string): string {
	const i = name.lastIndexOf('.');
	return i >= 0 ? name.slice(i + 1).toLowerCase() : '';
}

/** Prüft Dateiinhalt grob anhand der Signatur (PDF, Bilder). */
export function pruefeSignatur(daten: Buffer, mime: string): boolean {
	const start = daten.subarray(0, 12);
	switch (mime) {
		case 'application/pdf':
			return start.subarray(0, 5).toString('latin1') === '%PDF-';
		case 'image/png':
			return start
				.subarray(0, 8)
				.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
		case 'image/jpeg':
			return start[0] === 0xff && start[1] === 0xd8;
		case 'image/gif':
			return start.subarray(0, 3).toString('latin1') === 'GIF';
		default:
			return true;
	}
}

function dateiPfad(id: string): string {
	if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Ungültige Datei-ID');
	return path.join(pfade.dateien(), id.slice(0, 2), id);
}

/**
 * Speichert eine Datei im Datenverzeichnis. Bei `pruefen` werden Typ und Größe kontrolliert
 * (für Uploads; Mail-Anhänge werden ungeprüft übernommen, aber nie ausgeführt).
 */
export function dateiSpeichern(
	name: string,
	daten: Buffer,
	optionen: { mime?: string; pruefen?: boolean; textinhalt?: string | null } = {}
): Datei {
	const dateiname = sichererDateiname(name);
	let mime = optionen.mime || ERLAUBTE_TYPEN[endung(dateiname)] || 'application/octet-stream';
	if (optionen.pruefen) {
		const erwartet = ERLAUBTE_TYPEN[endung(dateiname)];
		if (!erwartet) throw new Error(`Dateityp „.${endung(dateiname)}“ ist nicht erlaubt.`);
		if (daten.length > MAX_UPLOAD_BYTES) throw new Error('Die Datei ist zu groß (max. 50 MB).');
		if (!pruefeSignatur(daten, erwartet))
			throw new Error('Der Dateiinhalt passt nicht zum Dateityp.');
		mime = erwartet;
	}
	const id = randomUUID();
	const ziel = dateiPfad(id);
	fs.mkdirSync(path.dirname(ziel), { recursive: true });
	fs.writeFileSync(ziel, daten);
	return getDb()
		.insert(datei)
		.values({
			id,
			name: dateiname,
			mime,
			groesse: daten.length,
			sha256: sha256(daten),
			textinhalt: optionen.textinhalt ?? null
		})
		.returning()
		.get();
}

export async function dateiAusUpload(file: File): Promise<Datei> {
	return dateiSpeichern(file.name, Buffer.from(await file.arrayBuffer()), { pruefen: true });
}

export function dateiHolen(id: string): Datei | null {
	return getDb().select().from(datei).where(eq(datei.id, id)).get() ?? null;
}

export function dateiLesen(id: string): Buffer {
	return fs.readFileSync(dateiPfad(id));
}

export function dateiLoeschen(id: string) {
	getDb().delete(datei).where(eq(datei.id, id)).run();
	fs.rmSync(dateiPfad(id), { force: true });
}

export function dateiTextSetzen(id: string, text: string | null) {
	getDb().update(datei).set({ textinhalt: text }).where(eq(datei.id, id)).run();
}
