import { describe, expect, it } from 'vitest';
import { betragEingabe, dateigroesse, datum, euro, plusTage, sterne } from './format';

describe('Formatierung', () => {
	it('formatiert Euro', () => {
		expect(euro(123456).replace(/\s/g, ' ')).toBe('1.234,56 €');
		expect(euro(null)).toBe('–');
		expect(betragEingabe(123450)).toBe('1234,50');
	});
	it('formatiert Datum', () => {
		expect(datum('2026-12-10')).toBe('10.12.2026');
		expect(plusTage('2026-12-30', 3)).toBe('2027-01-02');
	});
	it('formatiert Größen und Sterne', () => {
		expect(dateigroesse(1536)).toBe('1,5 KB');
		expect(sterne(3)).toBe('★★★☆☆');
	});
});
