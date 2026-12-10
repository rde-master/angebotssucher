import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pruneBackups } from './backup';
import { countPendingMigrations, migrateWithBackup, openDatabase } from './client';

const MIGRATIONS = path.resolve('drizzle');
let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'angebotssucher-test-'));
});
afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

describe('migrateWithBackup', () => {
	it('richtet eine neue Datenbank ohne Sicherung ein', async () => {
		const client = openDatabase(path.join(dir, 'app.db'));
		expect(countPendingMigrations(client, MIGRATIONS)).toBeNull();
		const result = await migrateWithBackup(client, {
			migrationsFolder: MIGRATIONS,
			backupDir: path.join(dir, 'sicherungen')
		});
		expect(result.applied).toBeGreaterThan(0);
		expect(result.backup).toBeUndefined();
		expect(countPendingMigrations(client, MIGRATIONS)).toBe(0);
		client.close();
	});

	it('legt keine Sicherung an, wenn nichts zu migrieren ist', async () => {
		const file = path.join(dir, 'app.db');
		const backupDir = path.join(dir, 'sicherungen');
		const first = openDatabase(file);
		await migrateWithBackup(first, { migrationsFolder: MIGRATIONS, backupDir });
		first.close();

		const second = openDatabase(file);
		const result = await migrateWithBackup(second, { migrationsFolder: MIGRATIONS, backupDir });
		expect(result).toEqual({ applied: 0, backup: undefined });
		second.close();
	});

	it('sichert eine bestehende Datenbank vor ausstehenden Migrationen', async () => {
		const file = path.join(dir, 'app.db');
		const backupDir = path.join(dir, 'sicherungen');
		// Älterer Stand: nur die erste Migration ist eingespielt
		const alt = path.join(dir, 'migrationen-alt');
		fs.cpSync(MIGRATIONS, alt, { recursive: true });
		const journalFile = path.join(alt, 'meta', '_journal.json');
		const journal = JSON.parse(fs.readFileSync(journalFile, 'utf8')) as { entries: unknown[] };
		journal.entries = journal.entries.slice(0, 1);
		fs.writeFileSync(journalFile, JSON.stringify(journal));
		const client = openDatabase(file);
		await migrateWithBackup(client, { migrationsFolder: alt, backupDir });
		expect(countPendingMigrations(client, MIGRATIONS)).toBeGreaterThan(0);
		const result = await migrateWithBackup(client, { migrationsFolder: MIGRATIONS, backupDir });
		expect(result.backup).toBeDefined();
		expect(fs.existsSync(result.backup!)).toBe(true);
		client.close();
	});
});

describe('pruneBackups', () => {
	it('behält nur die neuesten Sicherungen', () => {
		for (let i = 1; i <= 7; i++) {
			fs.writeFileSync(path.join(dir, `vor-migration-2026-01-0${i}T00-00-00-000Z.db`), '');
		}
		fs.writeFileSync(path.join(dir, 'andere-datei.db'), '');
		const removed = pruneBackups(dir, 5);
		expect(removed).toEqual([
			'vor-migration-2026-01-01T00-00-00-000Z.db',
			'vor-migration-2026-01-02T00-00-00-000Z.db'
		]);
		expect(fs.readdirSync(dir).sort()).toEqual([
			'andere-datei.db',
			'vor-migration-2026-01-03T00-00-00-000Z.db',
			'vor-migration-2026-01-04T00-00-00-000Z.db',
			'vor-migration-2026-01-05T00-00-00-000Z.db',
			'vor-migration-2026-01-06T00-00-00-000Z.db',
			'vor-migration-2026-01-07T00-00-00-000Z.db'
		]);
	});
});
