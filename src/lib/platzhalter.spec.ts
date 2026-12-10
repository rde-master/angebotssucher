import { describe, expect, it } from 'vitest';
import {
	ersetzeHtml,
	ersetzeText,
	unbekanntePlatzhalter,
	verwendetePlatzhalter
} from './platzhalter';

describe('Platzhalter', () => {
	it('findet verwendete und unbekannte Platzhalter', () => {
		const t = 'Hallo {{anrede}}, {{ firma }} und {{frsit}}';
		expect(verwendetePlatzhalter(t)).toEqual(['anrede', 'firma', 'frsit']);
		expect(unbekanntePlatzhalter(t)).toEqual(['frsit']);
	});
	it('ersetzt in Text und lässt Unbekanntes stehen', () => {
		expect(ersetzeText('{{projekt}} – {{x}}', { projekt: 'Dach' })).toBe('Dach – {{x}}');
	});
	it('maskiert HTML und wandelt Zeilenumbrüche', () => {
		expect(
			ersetzeHtml('<p>{{firma}}</p><p>{{meine_adresse}}</p>', {
				firma: 'A & B <GmbH>',
				meine_adresse: 'Weg 1\n12345 Ort'
			})
		).toBe('<p>A &amp; B &lt;GmbH&gt;</p><p>Weg 1<br>12345 Ort</p>');
	});
});
