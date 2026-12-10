import { describe, expect, it } from 'vitest';
import { formObject, parseBetrag } from './form';

describe('parseBetrag', () => {
	it.each([
		['1.234,56', 123456],
		['1234,5', 123450],
		['1234.56', 123456],
		['12.500', 1250000],
		['12 500 €', 1250000],
		['0', 0]
	])('%s → %i Cent', (input, cent) => {
		expect(parseBetrag(input)).toBe(cent);
	});
	it('lehnt Unsinn ab', () => {
		expect(parseBetrag('abc')).toBeNull();
	});
});

describe('formObject', () => {
	it('sammelt Arrays aus Feldern mit []', () => {
		const fd = new FormData();
		fd.append('name', 'x');
		fd.append('ids[]', '1');
		fd.append('ids[]', '2');
		expect(formObject(fd)).toEqual({ name: 'x', ids: ['1', '2'] });
	});
});
