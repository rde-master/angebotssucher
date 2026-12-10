import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';

export const MIGRATION_BACKUP_PREFIX = 'vor-migration-';

function timestamp(date: Date): string {
	// 2026-12-10T20-51-03-123Z: sortiert lexikografisch = chronologisch
	return date.toISOString().replace(/[:.]/g, '-');
}

/** Löscht ältere Sicherungen mit dem Präfix, sodass höchstens `keep` übrig bleiben. */
export function pruneBackups(
	dir: string,
	keep: number,
	prefix = MIGRATION_BACKUP_PREFIX
): string[] {
	if (!fs.existsSync(dir)) return [];
	const files = fs
		.readdirSync(dir)
		.filter((name) => name.startsWith(prefix) && name.endsWith('.db'))
		.sort();
	const remove = files.slice(0, Math.max(0, files.length - keep));
	for (const name of remove) fs.rmSync(path.join(dir, name), { force: true });
	return remove;
}

/**
 * Erstellt eine konsistente Kopie der Datenbank über die SQLite-Online-Backup-API
 * und behält nur die letzten `keep` Sicherungen.
 */
export async function backupDatabase(
	client: Database.Database,
	dir: string,
	keep = 5,
	now = new Date(),
	prefix = MIGRATION_BACKUP_PREFIX
): Promise<string> {
	fs.mkdirSync(dir, { recursive: true });
	const target = path.join(dir, `${prefix}${timestamp(now)}.db`);
	await client.backup(target);
	pruneBackups(dir, keep, prefix);
	return target;
}
