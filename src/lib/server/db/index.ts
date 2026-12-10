import path from 'node:path';
import { DATA_DIR } from '$app/env/private';
import { createDb, migrateWithBackup, openDatabase, type AppDatabase } from './client';

let instance: AppDatabase | undefined;

export const MIGRATIONS_FOLDER = path.resolve('drizzle');

export function databaseFile(): string {
	return path.join(DATA_DIR, 'angebotssucher.db');
}

/** Öffnet die Datenbank und spielt Migrationen ein. Wird einmal beim Start aufgerufen. */
export async function initDatabase(): Promise<AppDatabase> {
	if (instance) return instance;
	const client = openDatabase(databaseFile());
	const result = await migrateWithBackup(client, {
		migrationsFolder: MIGRATIONS_FOLDER,
		backupDir: path.join(DATA_DIR, 'sicherungen')
	});
	if (result.backup) console.info(`[db] Sicherung vor Migration: ${result.backup}`);
	if (result.applied > 0) console.info(`[db] ${result.applied} Migration(en) eingespielt`);
	instance = createDb(client);
	return instance;
}

export function getDb(): AppDatabase {
	if (!instance) throw new Error('Datenbank ist noch nicht initialisiert');
	return instance;
}
