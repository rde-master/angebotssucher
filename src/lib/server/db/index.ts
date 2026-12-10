import path from 'node:path';
import { DATA_DIR } from '$app/env/private';
import { log } from '../log';
import { createDb, migrateWithBackup, openDatabase, type AppDatabase } from './client';
import { getDb, hasDb, setDb } from './instance';

export { getDb };

export const MIGRATIONS_FOLDER = path.resolve('drizzle');

export function databaseFile(): string {
	return path.join(DATA_DIR, 'angebotssucher.db');
}

/** Öffnet die Datenbank und spielt Migrationen ein. Wird einmal beim Start aufgerufen. */
export async function initDatabase(): Promise<AppDatabase> {
	if (hasDb()) return getDb();
	const client = openDatabase(databaseFile());
	const result = await migrateWithBackup(client, {
		migrationsFolder: MIGRATIONS_FOLDER,
		backupDir: path.join(DATA_DIR, 'sicherungen')
	});
	if (result.backup) log.info('db', `Sicherung vor Migration: ${result.backup}`);
	if (result.applied > 0) log.info('db', `${result.applied} Migration(en) eingespielt`);
	const db = createDb(client);
	setDb(db);
	return db;
}
