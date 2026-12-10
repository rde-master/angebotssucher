import { describe, expect, it } from 'vitest';
import {
	parseAppSecret,
	parseBaseUrl,
	parseDataDir,
	parseLogLevel,
	parsePort,
	requireAppSecret
} from './env-parsers';

describe('parseAppSecret', () => {
	it('ist beim Auswerten optional', () => {
		expect(parseAppSecret(undefined)).toBeUndefined();
		expect(parseAppSecret('   ')).toBeUndefined();
	});
	it('verlangt mindestens 32 Zeichen', () => {
		expect(() => parseAppSecret('kurz')).toThrow(/zu kurz/);
		expect(parseAppSecret('x'.repeat(32))).toBe('x'.repeat(32));
	});
});

describe('requireAppSecret', () => {
	it('verlangt beim Start einen Wert', () => {
		expect(() => requireAppSecret(undefined)).toThrow(/nicht gesetzt/);
		expect(requireAppSecret('x'.repeat(32))).toBe('x'.repeat(32));
	});
});

describe('parsePort', () => {
	it('nutzt 3000 als Standard', () => {
		expect(parsePort(undefined)).toBe(3000);
		expect(parsePort('')).toBe(3000);
	});
	it('akzeptiert gültige Ports und lehnt ungültige ab', () => {
		expect(parsePort('8080')).toBe(8080);
		expect(() => parsePort('abc')).toThrow();
		expect(() => parsePort('70000')).toThrow();
	});
});

describe('parseDataDir', () => {
	it('nutzt /data als Standard', () => {
		expect(parseDataDir(undefined)).toBe('/data');
		expect(parseDataDir('./data')).toBe('./data');
	});
});

describe('parseBaseUrl', () => {
	it('ist optional', () => {
		expect(parseBaseUrl(undefined)).toBeUndefined();
	});
	it('entfernt abschließende Schrägstriche', () => {
		expect(parseBaseUrl('https://angebote.example.lan/')).toBe('https://angebote.example.lan');
	});
	it('lehnt ungültige Adressen ab', () => {
		expect(() => parseBaseUrl('kein-url')).toThrow();
		expect(() => parseBaseUrl('ftp://example.lan')).toThrow();
	});
});

describe('parseLogLevel', () => {
	it('nutzt info als Standard und prüft Werte', () => {
		expect(parseLogLevel(undefined)).toBe('info');
		expect(parseLogLevel('DEBUG')).toBe('debug');
		expect(() => parseLogLevel('laut')).toThrow();
	});
});
