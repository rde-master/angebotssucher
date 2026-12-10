import bibliotheken from 'virtual:bibliotheken';
import { getDb } from '#lib/server/db/instance.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const sqlite = getDb().$client.prepare('SELECT sqlite_version() AS v').get() as { v: string };
	return {
		bibliotheken,
		umgebung: { node: process.versions.node, sqlite: sqlite.v }
	};
};
