import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import yazl from 'yazl';
import { createDb, openDatabase } from '../db/client';
import { getDb, hasDb, setDb } from '../db/instance';
import { getDataDir, pfade, setDataDir } from '../pfade';
import { dateiLesen, dateiSpeichern } from './dateien';
import { firmaAnlegen, firmenListe } from './firmen';
import { firmaHinzufuegen, projektAnhangHinzufuegen, projektAnlegen } from './projekte';
import { backupErstellen, SicherungsFehler, wiederherstellen } from './sicherung';
import { speicherplatz } from './speicherplatz';
import { standardDatenAnlegen } from './stammdaten';

const MIGRATIONEN = path.resolve('drizzle');

function oeffneDb(): Promise<void> {
	if (hasDb()) return Promise.resolve();
	const client = openDatabase(pfade.datenbank());
	const db = createDb(client);
	migrate(db, { migrationsFolder: MIGRATIONEN });
	setDb(db);
	return Promise.resolve();
}

async function zipMit(eintraege: Record<string, string>): Promise<string> {
	const zip = new yazl.ZipFile();
	for (const [name, inhalt] of Object.entries(eintraege)) zip.addBuffer(Buffer.from(inhalt), name);
	zip.end();
	const ziel = path.join(getDataDir(), `test-${Math.random()}.zip`);
	await pipeline(zip.outputStream, fs.createWriteStream(ziel));
	return ziel;
}

describe('Backup und Wiederherstellung', () => {
	let alt: string;

	beforeEach(async () => {
		alt = getDataDir();
		setDb(undefined);
		setDataDir(fs.mkdtempSync(path.join(os.tmpdir(), 'angebotssucher-sicherung-')));
		await oeffneDb();
		standardDatenAnlegen();
	});

	afterEach(() => {
		if (hasDb()) getDb().$client.close();
		setDb(undefined);
		fs.rmSync(getDataDir(), { recursive: true, force: true });
		setDataDir(alt);
	});

	it('sichert Datenbank und Dateien und stellt sie wieder her', async () => {
		firmaAnlegen({ name: 'Vorher GmbH' });
		const d = dateiSpeichern('plan.pdf', Buffer.from('%PDF-1.4 Plan'));
		const b = await backupErstellen('9.9.9');
		expect(b.dateien).toBe(1);

		// Danach geänderter Stand
		firmaAnlegen({ name: 'Nachher GmbH' });
		fs.rmSync(path.join(pfade.dateien(), d.id.slice(0, 2), d.id));
		dateiSpeichern('neu.pdf', Buffer.from('%PDF-1.4 Neu'));

		const manifest = await wiederherstellen(b.pfad, { migrationsFolder: MIGRATIONEN, oeffneDb });
		expect(manifest.version).toBe('9.9.9');
		expect(firmenListe().map((f) => f.name)).toEqual(['Vorher GmbH']);
		expect(dateiLesen(d.id).toString()).toBe('%PDF-1.4 Plan');
		expect(
			fs.readdirSync(pfade.sicherungen()).some((n) => n.startsWith('vor-wiederherstellung-'))
		).toBe(true);
		// Keine Reste der Zwischenschritte
		expect(
			fs.readdirSync(getDataDir()).filter((n) => /wiederherstellung-|dateien-alt-/.test(n))
		).toEqual([]);
	});

	it('lehnt fremde oder manipulierte Archive ab und lässt den Stand unverändert', async () => {
		firmaAnlegen({ name: 'Bleibt GmbH' });
		const ohneManifest = await zipMit({ 'angebotssucher.db': 'x' });
		await expect(
			wiederherstellen(ohneManifest, { migrationsFolder: MIGRATIONEN, oeffneDb })
		).rejects.toThrow(SicherungsFehler);

		const fremd = await zipMit({
			'manifest.json': JSON.stringify({ app: 'angebotssucher', version: '1' }),
			'angebotssucher.db': 'x',
			'skript.sh': 'rm -rf /'
		});
		await expect(
			wiederherstellen(fremd, { migrationsFolder: MIGRATIONEN, oeffneDb })
		).rejects.toThrow(/Unerwarteter Eintrag/);

		const kaputteDb = await zipMit({
			'manifest.json': JSON.stringify({ app: 'angebotssucher', version: '1' }),
			'angebotssucher.db': 'keine datenbank'
		});
		await expect(
			wiederherstellen(kaputteDb, { migrationsFolder: MIGRATIONEN, oeffneDb })
		).rejects.toThrow(SicherungsFehler);

		const keinZip = path.join(getDataDir(), 'kein.zip');
		fs.writeFileSync(keinZip, 'hallo');
		await expect(
			wiederherstellen(keinZip, { migrationsFolder: MIGRATIONEN, oeffneDb })
		).rejects.toThrow(/kein gültiges ZIP/);

		expect(firmenListe().map((f) => f.name)).toEqual(['Bleibt GmbH']);
	});

	it('zeigt Speicherplatz insgesamt und je Projekt', () => {
		const p = projektAnlegen({ titel: 'Dach' });
		projektAnlegen({ titel: 'Leer' });
		const d = dateiSpeichern('plan.pdf', Buffer.alloc(5000, 1));
		projektAnhangHinzufuegen(p.id, d.id);
		firmaHinzufuegen(p.id, firmaAnlegen({ name: 'A' }).id, null);
		const s = speicherplatz();
		expect(s.anhaenge).toBe(5000);
		expect(s.datenbank).toBeGreaterThan(0);
		expect(s.gesamt).toBe(s.datenbank + s.mails + s.anhaenge);
		expect(s.projekte[0]).toMatchObject({ titel: 'Dach', bytes: 5000, dateien: 1 });
		expect(s.projekte.find((x) => x.titel === 'Leer')).toMatchObject({ bytes: 0, dateien: 0 });
		expect(s.datentraeger?.gesamt).toBeGreaterThan(0);
	});
});
