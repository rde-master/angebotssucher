/**
 * Backup als ZIP (konsistente SQLite-Kopie + alle Dateien) und Wiederherstellung daraus.
 *
 * Aufbau des ZIP:
 *   manifest.json            – App, Version, Zeitpunkt
 *   angebotssucher.db        – Datenbank (Online-Backup-API)
 *   dateien/<xx>/<uuid>      – Anhänge, Mails (Rohdaten), Uploads
 */
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import Database from 'better-sqlite3';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import yauzl from 'yauzl';
import yazl from 'yazl';
import { backupDatabase } from '../db/backup';
import { getDb, setDb } from '../db/instance';
import { jobsAnhalten } from '../jobs/index';
import { log } from '../log';
import { getDataDir, pfade } from '../pfade';

export const MANIFEST_APP = 'angebotssucher';
const DB_NAME = 'angebotssucher.db';
const DATEI_EINTRAG = /^dateien\/([0-9a-f]{2})\/([0-9a-f-]{36})$/;

function zeitstempel(d = new Date()) {
	return d.toISOString().replace(/[:.]/g, '-');
}

function dateienAuflisten(): { pfad: string; eintrag: string }[] {
	const basis = pfade.dateien();
	if (!fs.existsSync(basis)) return [];
	const liste: { pfad: string; eintrag: string }[] = [];
	for (const ordner of fs.readdirSync(basis)) {
		if (!/^[0-9a-f]{2}$/.test(ordner)) continue;
		const dir = path.join(basis, ordner);
		if (!fs.statSync(dir).isDirectory()) continue;
		for (const name of fs.readdirSync(dir)) {
			const eintrag = `dateien/${ordner}/${name}`;
			if (DATEI_EINTRAG.test(eintrag)) liste.push({ pfad: path.join(dir, name), eintrag });
		}
	}
	return liste;
}

export type BackupErgebnis = { pfad: string; dateiname: string; dateien: number };

/**
 * Erstellt ein Backup-ZIP im Ordner `sicherungen/` (temporär; der Aufrufer liefert es aus und
 * löscht es danach). Dateien werden ungepackt gespeichert (PDFs/Bilder sind schon komprimiert).
 */
export async function backupErstellen(
	version: string,
	jetzt = new Date()
): Promise<BackupErgebnis> {
	const dir = pfade.sicherungen();
	fs.mkdirSync(dir, { recursive: true });
	// Übrig gebliebene temporäre Dateien (z. B. nach Abbruch) älter als 1 Stunde entfernen
	for (const name of fs.readdirSync(dir)) {
		const p = path.join(dir, name);
		if (name.startsWith('tmp-') && Date.now() - fs.statSync(p).mtimeMs > 3_600_000) {
			fs.rmSync(p, { force: true });
		}
	}
	const ts = zeitstempel(jetzt);
	const dbKopie = path.join(dir, `tmp-backup-${ts}.db`);
	const dateiname = `angebotssucher-backup-${ts.slice(0, 19)}.zip`;
	const ziel = path.join(dir, `tmp-${dateiname}`);
	try {
		await getDb().$client.backup(dbKopie);
		const dateien = dateienAuflisten();
		const zip = new yazl.ZipFile();
		zip.addBuffer(
			Buffer.from(
				JSON.stringify(
					{ app: MANIFEST_APP, version, erstelltAm: jetzt.toISOString(), dateien: dateien.length },
					null,
					2
				)
			),
			'manifest.json'
		);
		zip.addFile(dbKopie, DB_NAME, { compress: true });
		for (const d of dateien) zip.addFile(d.pfad, d.eintrag, { compress: false });
		zip.end();
		await pipeline(zip.outputStream, fs.createWriteStream(ziel));
		return { pfad: ziel, dateiname, dateien: dateien.length };
	} catch (e) {
		fs.rmSync(ziel, { force: true });
		throw e;
	} finally {
		fs.rmSync(dbKopie, { force: true });
	}
}

/** Fehler, die dem Nutzer angezeigt werden können. */
export class SicherungsFehler extends Error {}

type Manifest = { app: string; version: string; erstelltAm: string };

/** Entpackt und prüft ein Backup-ZIP in `ziel`; wirft SicherungsFehler bei ungültigem Inhalt. */
export async function backupEntpacken(zipPfad: string, ziel: string): Promise<Manifest> {
	let zip: yauzl.ZipFile;
	try {
		zip = await yauzl.openPromise(zipPfad, {
			lazyEntries: true,
			validateEntrySizes: true,
			strictFileNames: true
		});
	} catch {
		throw new SicherungsFehler('Die Datei ist kein gültiges ZIP-Archiv.');
	}
	let manifest: Manifest | null = null;
	let hatDb = false;
	const frei = fs.statfsSync(getDataDir());
	let summe = 0;
	try {
		await new Promise<void>((resolve, reject) => {
			zip.on('error', reject);
			zip.on('end', () => resolve());
			zip.on('entry', (entry: yauzl.Entry) => {
				void (async () => {
					try {
						const name = entry.fileName;
						if (name.endsWith('/')) return zip.readEntry();
						// Nur bekannte Einträge; Pfade werden nie aus dem Archiv übernommen
						let zielPfad: string;
						if (name === 'manifest.json') {
							if (entry.uncompressedSize > 64 * 1024)
								throw new SicherungsFehler('manifest.json ist zu groß.');
							const daten = await lesen(zip, entry);
							manifest = JSON.parse(daten.toString('utf8')) as Manifest;
							return zip.readEntry();
						} else if (name === DB_NAME) {
							zielPfad = path.join(ziel, DB_NAME);
							hatDb = true;
						} else {
							const m = DATEI_EINTRAG.exec(name);
							if (!m || m[2].slice(0, 2) !== m[1]) {
								throw new SicherungsFehler(`Unerwarteter Eintrag im Archiv: ${name.slice(0, 100)}`);
							}
							zielPfad = path.join(ziel, 'dateien', m[1], m[2]);
						}
						summe += entry.uncompressedSize;
						if (summe > frei.bavail * frei.bsize * 0.95) {
							throw new SicherungsFehler(
								'Nicht genug freier Speicherplatz für die Wiederherstellung.'
							);
						}
						fs.mkdirSync(path.dirname(zielPfad), { recursive: true });
						const strom = await zip.openReadStreamPromise(entry);
						await pipeline(strom, fs.createWriteStream(zielPfad, { flags: 'wx' }));
						zip.readEntry();
					} catch (e) {
						reject(e instanceof Error ? e : new Error(String(e)));
					}
				})();
			});
			zip.readEntry();
		});
	} catch (e) {
		if (e instanceof SicherungsFehler) throw e;
		throw new SicherungsFehler(`Das Archiv ist beschädigt: ${(e as Error).message}`);
	} finally {
		zip.close();
	}
	const m = manifest as Manifest | null;
	if (!m || m.app !== MANIFEST_APP) {
		throw new SicherungsFehler('Das Archiv ist keine Sicherung des Angebotssuchers.');
	}
	if (!hatDb) throw new SicherungsFehler('Im Archiv fehlt die Datenbank.');
	return m;
}

async function lesen(zip: yauzl.ZipFile, entry: yauzl.Entry): Promise<Buffer> {
	const strom = await zip.openReadStreamPromise(entry);
	const teile: Buffer[] = [];
	for await (const teil of strom) teile.push(teil as Buffer);
	return Buffer.concat(teile);
}

/** Prüft die entpackte Datenbank: lesbar, unbeschädigt, nicht aus einer neueren App-Version. */
export function datenbankPruefen(dbPfad: string, migrationsFolder: string) {
	let client: Database.Database;
	try {
		client = new Database(dbPfad, { readonly: true, fileMustExist: true });
	} catch {
		throw new SicherungsFehler('Die Datenbank im Archiv lässt sich nicht öffnen.');
	}
	try {
		const ok = client.pragma('integrity_check', { simple: true });
		if (ok !== 'ok') throw new SicherungsFehler('Die Datenbank im Archiv ist beschädigt.');
		const tabelle = client
			.prepare(`SELECT name FROM sqlite_master WHERE type='table' AND name='__drizzle_migrations'`)
			.get();
		if (!tabelle) throw new SicherungsFehler('Die Datenbank im Archiv ist unvollständig.');
		const letzte = client
			.prepare('SELECT max(created_at) AS t FROM __drizzle_migrations')
			.get() as { t: number | null };
		const bekannt = Math.max(
			0,
			...readMigrationFiles({ migrationsFolder }).map((x) => x.folderMillis)
		);
		if (letzte.t !== null && Number(letzte.t) > bekannt) {
			throw new SicherungsFehler(
				'Die Sicherung stammt aus einer neueren Version. Bitte zuerst die App aktualisieren.'
			);
		}
	} catch (e) {
		if (e instanceof SicherungsFehler) throw e;
		throw new SicherungsFehler('Die Datenbank im Archiv ist beschädigt.');
	} finally {
		client.close();
	}
}

let laeuft = false;

/**
 * Stellt ein Backup-ZIP wieder her. Vorher wird der aktuelle Stand in `sicherungen/` gesichert
 * (Datenbank). Hintergrundjobs ruhen währenddessen. `oeffneDb` initialisiert die Datenbank neu
 * (inkl. Migrationen für ältere Sicherungen).
 */
export async function wiederherstellen(
	zipPfad: string,
	optionen: { migrationsFolder: string; oeffneDb: () => Promise<unknown> }
): Promise<Manifest> {
	if (laeuft) throw new SicherungsFehler('Es läuft bereits eine Wiederherstellung.');
	laeuft = true;
	const basis = getDataDir();
	const ts = zeitstempel();
	const staging = path.join(basis, `wiederherstellung-${ts}`);
	let fortsetzen: (() => void) | null = null;
	try {
		fs.mkdirSync(staging, { recursive: true });
		const manifest = await backupEntpacken(zipPfad, staging);
		datenbankPruefen(path.join(staging, DB_NAME), optionen.migrationsFolder);

		fortsetzen = await jobsAnhalten();
		// Sicherheitskopie des aktuellen Stands (nur DB; die alten Dateien bleiben bis zum Erfolg)
		const client = getDb().$client;
		const sicherheit = await backupDatabase(
			client,
			pfade.sicherungen(),
			3,
			new Date(),
			'vor-wiederherstellung-'
		);
		log.info('sicherung', `Aktueller Stand gesichert: ${path.basename(sicherheit)}`);

		client.close();
		setDb(undefined);
		const dbPfad = pfade.datenbank();
		const alteDateien = path.join(basis, `dateien-alt-${ts}`);
		const dateienDa = fs.existsSync(pfade.dateien());
		if (dateienDa) fs.renameSync(pfade.dateien(), alteDateien);
		try {
			for (const endung of ['-wal', '-shm']) fs.rmSync(dbPfad + endung, { force: true });
			fs.copyFileSync(path.join(staging, DB_NAME), dbPfad);
			const neueDateien = path.join(staging, 'dateien');
			if (fs.existsSync(neueDateien)) fs.renameSync(neueDateien, pfade.dateien());
			else fs.mkdirSync(pfade.dateien(), { recursive: true });
			await optionen.oeffneDb();
		} catch (e) {
			// Zurückrollen: alte Dateien und gesicherte DB wieder einsetzen
			log.error('sicherung', 'Wiederherstellung fehlgeschlagen, setze alten Stand zurück', e);
			fs.rmSync(pfade.dateien(), { recursive: true, force: true });
			if (dateienDa) fs.renameSync(alteDateien, pfade.dateien());
			for (const endung of ['-wal', '-shm']) fs.rmSync(dbPfad + endung, { force: true });
			fs.copyFileSync(sicherheit, dbPfad);
			await optionen.oeffneDb();
			throw new SicherungsFehler(
				'Die Wiederherstellung ist fehlgeschlagen; der alte Stand ist wieder aktiv.'
			);
		}
		fs.rmSync(alteDateien, { recursive: true, force: true });
		log.info(
			'sicherung',
			`Sicherung vom ${manifest.erstelltAm} (Version ${manifest.version}) wiederhergestellt`
		);
		return manifest;
	} finally {
		fs.rmSync(staging, { recursive: true, force: true });
		fortsetzen?.();
		laeuft = false;
	}
}
