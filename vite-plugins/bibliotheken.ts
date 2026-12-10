import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';

export type Bibliothek = { name: string; version: string; lizenz: string; dev: boolean };
export type Bibliotheken = {
	laufzeit: Bibliothek[];
	entwicklung: Bibliothek[];
	indirekt: Bibliothek[];
};

type Lock = {
	packages: Record<
		string,
		{
			version?: string;
			license?: string;
			dev?: boolean;
			dependencies?: Record<string, string>;
			devDependencies?: Record<string, string>;
		}
	>;
};

/** Liest alle installierten Pakete aus package-lock.json. */
export function leseBibliotheken(lockfile: string): Bibliotheken {
	const lock = JSON.parse(readFileSync(lockfile, 'utf8')) as Lock;
	const root = lock.packages[''] ?? {};
	const direktLaufzeit = new Set(Object.keys(root.dependencies ?? {}));
	const direktDev = new Set(Object.keys(root.devDependencies ?? {}));
	const result: Bibliotheken = { laufzeit: [], entwicklung: [], indirekt: [] };
	const gesehen = new Set<string>();

	for (const [pfad, info] of Object.entries(lock.packages)) {
		if (!pfad || !info.version) continue;
		const name = pfad.slice(pfad.lastIndexOf('node_modules/') + 'node_modules/'.length);
		const eintrag: Bibliothek = {
			name,
			version: info.version,
			lizenz: info.license ?? '–',
			dev: info.dev === true
		};
		const schluessel = `${name}@${info.version}`;
		if (gesehen.has(schluessel)) continue;
		gesehen.add(schluessel);
		const istDirekt = pfad === `node_modules/${name}`;
		if (istDirekt && direktLaufzeit.has(name)) result.laufzeit.push(eintrag);
		else if (istDirekt && direktDev.has(name)) result.entwicklung.push(eintrag);
		else result.indirekt.push(eintrag);
	}
	const sort = (a: Bibliothek, b: Bibliothek) => a.name.localeCompare(b.name);
	result.laufzeit.sort(sort);
	result.entwicklung.sort(sort);
	result.indirekt.sort(sort);
	return result;
}

const VIRTUAL = 'virtual:bibliotheken';

/** Stellt die Bibliotheksliste beim Build als Modul `virtual:bibliotheken` bereit. */
export function bibliotheken(lockfile: string): Plugin {
	return {
		name: 'angebotssucher-bibliotheken',
		resolveId(id) {
			return id === VIRTUAL ? '\0' + VIRTUAL : undefined;
		},
		load(id) {
			if (id !== '\0' + VIRTUAL) return undefined;
			this.addWatchFile(lockfile);
			return `export default ${JSON.stringify(leseBibliotheken(lockfile))};`;
		}
	};
}
