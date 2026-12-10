import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { createDb, type AppDatabase } from '../db/client';
import { setDb } from '../db/instance';
import { setDataDir } from '../pfade';
import { standardDatenAnlegen } from '../services/stammdaten';

/** Frische In-Memory-Datenbank mit allen Migrationen und Standarddaten, als aktive Instanz gesetzt. */
export function useTestDb(): AppDatabase {
	const client = new Database(':memory:');
	client.pragma('foreign_keys = ON');
	const db = createDb(client);
	migrate(db, { migrationsFolder: path.resolve('drizzle') });
	setDb(db);
	setDataDir(fs.mkdtempSync(path.join(os.tmpdir(), 'angebotssucher-daten-')));
	standardDatenAnlegen();
	return db;
}
