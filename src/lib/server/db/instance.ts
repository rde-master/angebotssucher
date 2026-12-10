import type { AppDatabase } from './client';

let instance: AppDatabase | undefined;

export function setDb(db: AppDatabase | undefined) {
	instance = db;
}

export function getDb(): AppDatabase {
	if (!instance) throw new Error('Datenbank ist noch nicht initialisiert');
	return instance;
}

export function hasDb(): boolean {
	return instance !== undefined;
}
