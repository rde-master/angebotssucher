import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { leseBibliotheken } from './bibliotheken';

describe('leseBibliotheken', () => {
	it('trennt direkte Laufzeit-, Entwicklungs- und indirekte Abhängigkeiten', () => {
		const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lock-')), 'package-lock.json');
		fs.writeFileSync(
			file,
			JSON.stringify({
				packages: {
					'': { dependencies: { a: '^1' }, devDependencies: { b: '^2' } },
					'node_modules/a': { version: '1.0.0', license: 'MIT' },
					'node_modules/b': { version: '2.0.0', license: 'ISC', dev: true },
					'node_modules/c': { version: '3.0.0', dev: true },
					'node_modules/b/node_modules/a': { version: '0.9.0' }
				}
			})
		);
		const result = leseBibliotheken(file);
		expect(result.laufzeit.map((b) => b.name)).toEqual(['a']);
		expect(result.entwicklung.map((b) => `${b.name}@${b.version}`)).toEqual(['b@2.0.0']);
		expect(result.indirekt.map((b) => `${b.name}@${b.version}`)).toEqual(['a@0.9.0', 'c@3.0.0']);
	});

	it('liest das echte package-lock.json', () => {
		const result = leseBibliotheken(path.resolve('package-lock.json'));
		expect(result.laufzeit.some((b) => b.name === 'better-sqlite3')).toBe(true);
		expect(result.entwicklung.some((b) => b.name === 'vite')).toBe(true);
	});
});
