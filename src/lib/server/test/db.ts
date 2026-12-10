import path from 'node:path';
import Database from 'better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { createDb, type AppDatabase } from '../db/client';
import { setDb } from '../db/instance';

/** Frische In-Memory-Datenbank mit allen Migrationen, als aktive Instanz gesetzt. */
export function useTestDb(): AppDatabase {
	const client = new Database(':memory:');
	client.pragma('foreign_keys = ON');
	const db = createDb(client);
	migrate(db, { migrationsFolder: path.resolve('drizzle') });
	setDb(db);
	return db;
}
