import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { backupDatabase } from './backup';
import * as schema from './schema';

export type AppDatabase = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

export function openDatabase(file: string): Database.Database {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const client = new Database(file);
	client.pragma('journal_mode = WAL');
	client.pragma('foreign_keys = ON');
	client.pragma('busy_timeout = 5000');
	return client;
}

/** Anzahl der noch nicht eingespielten Migrationen; `null`, wenn die DB noch leer ist. */
export function countPendingMigrations(
	client: Database.Database,
	migrationsFolder: string
): number | null {
	const migrations = readMigrationFiles({ migrationsFolder });
	const table = client
		.prepare(
			`SELECT name FROM sqlite_master WHERE type = 'table' AND name = '__drizzle_migrations'`
		)
		.get();
	if (!table) return null;
	const last = client
		.prepare(`SELECT created_at FROM __drizzle_migrations ORDER BY created_at DESC LIMIT 1`)
		.get() as { created_at: number } | undefined;
	const lastApplied = last ? Number(last.created_at) : 0;
	return migrations.filter((m) => m.folderMillis > lastApplied).length;
}

export interface MigrateOptions {
	migrationsFolder: string;
	backupDir: string;
	keepBackups?: number;
}

/**
 * Spielt ausstehende Migrationen ein. Bei einer bestehenden Datenbank wird vorher
 * automatisch eine Sicherung angelegt (die letzten `keepBackups` bleiben erhalten).
 */
export async function migrateWithBackup(
	client: Database.Database,
	options: MigrateOptions
): Promise<{ applied: number; backup?: string }> {
	const pending = countPendingMigrations(client, options.migrationsFolder);
	let backup: string | undefined;
	if (pending !== null && pending > 0) {
		backup = await backupDatabase(client, options.backupDir, options.keepBackups ?? 5);
	}
	const db = drizzle(client, { schema });
	migrate(db, { migrationsFolder: options.migrationsFolder });
	const total = readMigrationFiles({ migrationsFolder: options.migrationsFolder }).length;
	return { applied: pending === null ? total : pending, backup };
}

export function createDb(client: Database.Database): AppDatabase {
	return drizzle(client, { schema });
}
