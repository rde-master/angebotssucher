import { beforeEach, describe, expect, it } from 'vitest';
import { useTestDb } from '../test/db';
import {
	anredeFuer,
	firmaAnlegen,
	firmaHolen,
	firmenListe,
	kontaktLoeschen,
	kontaktSpeichern,
	kontakteDerFirma,
	moeglicheDuplikate,
	normalisiereDomain,
	normalisiereFirmenname
} from './firmen';
import { gewerkAnlegen, gewerkeListe } from './stammdaten';

beforeEach(() => {
	useTestDb();
});

describe('Hilfsfunktionen', () => {
	it('normalisiert Domains', () => {
		expect(normalisiereDomain('https://www.Dach-Meier.de/kontakt')).toBe('dach-meier.de');
		expect(normalisiereDomain('info@dach-meier.de')).toBe('dach-meier.de');
		expect(normalisiereDomain('kein domain')).toBeNull();
	});
	it('normalisiert Firmennamen', () => {
		expect(normalisiereFirmenname('Dach Meier GmbH & Co. KG')).toBe('dach meier');
		expect(normalisiereFirmenname('Müller Bau e.K.')).toBe('mueller bau');
	});
	it('bildet die Anrede', () => {
		expect(anredeFuer({ anrede: 'herr', titel: 'Dr.', vorname: 'Max', nachname: 'Müller' })).toBe(
			'Sehr geehrter Herr Dr. Müller'
		);
		expect(anredeFuer({ anrede: 'frau', titel: null, vorname: null, nachname: 'Schmidt' })).toBe(
			'Sehr geehrte Frau Schmidt'
		);
		expect(anredeFuer(null)).toBe('Sehr geehrte Damen und Herren');
		expect(anredeFuer({ anrede: 'keine', titel: null, vorname: 'A', nachname: 'B' })).toBe(
			'Sehr geehrte Damen und Herren'
		);
	});
});

describe('Firmen', () => {
	it('legt eine Firma mit Gewerken und Domain aus der Website an', () => {
		const dach = gewerkeListe().find((g) => g.name === 'Dach')!;
		const f = firmaAnlegen({
			name: 'Dach Meier GmbH',
			website: 'www.dach-meier.de',
			gewerkIds: [dach.id]
		});
		const geladen = firmaHolen(f.id)!;
		expect(geladen.website).toBe('https://www.dach-meier.de');
		expect(geladen.domains).toEqual(['dach-meier.de']);
		expect(geladen.gewerke.map((g) => g.name)).toEqual(['Dach']);
	});

	it('lehnt Freemail-Domains als Firmendomain ab', () => {
		expect(() => firmaAnlegen({ name: 'X', domains: ['gmail.com'] })).toThrow(/Freemail/);
	});

	it('findet Duplikate über Name, Domain und E-Mail', () => {
		const f = firmaAnlegen({ name: 'Dach Meier GmbH', domains: ['dach-meier.de'] });
		kontaktSpeichern(f.id, { anrede: 'herr', nachname: 'Meier', email: 'chef@gmail.com' });
		expect(moeglicheDuplikate({ name: 'Dach-Meier' })[0]?.grund).toBe('gleicher Name');
		expect(moeglicheDuplikate({ name: 'Ganz anders', domains: ['dach-meier.de'] })).toHaveLength(1);
		expect(moeglicheDuplikate({ emails: ['CHEF@gmail.com'] })).toHaveLength(1);
		expect(moeglicheDuplikate({ emails: ['jemand@gmail.com'] })).toHaveLength(0);
		expect(moeglicheDuplikate({ name: 'Dach Meier' }, f.id)).toHaveLength(0);
	});

	it('filtert nach Suche, Gewerk, Favorit und Bewertung', () => {
		const g = gewerkAnlegen('Solar');
		firmaAnlegen({ name: 'Sonnenschein', gewerkIds: [g.id], favorit: true, bewertung: 5 });
		firmaAnlegen({ name: 'Regenbogen', bewertung: 2 });
		expect(firmenListe({ suche: 'sonne' }).map((f) => f.name)).toEqual(['Sonnenschein']);
		expect(firmenListe({ gewerkId: g.id })).toHaveLength(1);
		expect(firmenListe({ favorit: true })).toHaveLength(1);
		expect(firmenListe({ minBewertung: 3 })).toHaveLength(1);
		expect(firmenListe()).toHaveLength(2);
	});
});

describe('Kontakte', () => {
	it('verwaltet den Hauptkontakt und übernimmt die Domain', () => {
		const f = firmaAnlegen({ name: 'Elektro Blitz' });
		const a = kontaktSpeichern(f.id, {
			anrede: 'frau',
			nachname: 'Blitz',
			email: 'Info@Elektro-Blitz.de'
		});
		expect(a.hauptkontakt).toBe(true);
		expect(a.email).toBe('info@elektro-blitz.de');
		expect(firmaHolen(f.id)!.domains).toEqual(['elektro-blitz.de']);
		const b = kontaktSpeichern(f.id, { anrede: 'herr', nachname: 'Funke', hauptkontakt: true });
		expect(kontakteDerFirma(f.id).find((k) => k.hauptkontakt)?.id).toBe(b.id);
		kontaktLoeschen(f.id, b.id);
		expect(kontakteDerFirma(f.id)[0].hauptkontakt).toBe(true);
	});
});
