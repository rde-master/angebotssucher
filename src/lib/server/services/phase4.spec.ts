import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDb } from '../db/instance';
import { mail, projektFirma } from '../db/schema';
import { setAppSecret } from '../geheimnis';
import { useTestDb } from '../test/db';
import { angebotAnlegen, kriterienSpeichern } from './angebote';
import { aufgabeAnlegen } from './aufgaben';
import { dateiSpeichern, dateiTextSetzen } from './dateien';
import { getEinstellung, setEinstellung } from './einstellungen';
import { firmaAnlegen, kontaktSpeichern } from './firmen';
import { ablaufendeAngebote, nachfassenFaellig } from './hinweise';
import { kalenderFeed, kalenderTokenErzeugen, kalenderTokenPruefen } from './kalender';
import { notizAnlegen } from './notizen';
import { preisvergleich } from './preisvergleich';
import {
	firmaHinzufuegen,
	projektAnhangHinzufuegen,
	projektAnlegen,
	projektBudgetsSetzen
} from './projekte';
import {
	benachrichtige,
	pushoverSpeichern,
	taeglicheZusammenfassung,
	zusammenfassung
} from './pushover';
import { gewerkeListe } from './stammdaten';
import { ftsAbfrage, suchen } from './suche';
import { anstehendeTermine, terminAnlegen } from './termine';

function gesendet(pfId: number, tageHer: number) {
	const datum = new Date(Date.now() - tageHer * 86_400_000).toISOString();
	const pf = getDb().select().from(projektFirma).where(eq(projektFirma.id, pfId)).get()!;
	getDb()
		.insert(mail)
		.values({
			richtung: 'aus',
			projektId: pf.projektId,
			projektFirmaId: pfId,
			firmaId: pf.firmaId,
			messageId: `<${pfId}-${tageHer}-${Math.random()}@x>`,
			von: 'ich@x.de',
			an: ['a@b.de'],
			betreff: 'Anfrage',
			art: 'anfrage',
			versandStatus: 'gesendet',
			datum
		})
		.run();
	getDb().update(projektFirma).set({ angefragtAm: datum }).where(eq(projektFirma.id, pfId)).run();
}

describe('Preisvergleich', () => {
	beforeEach(() => useTestDb());

	it('vergleicht je Gewerk nach Brutto mit Differenz und Budget', () => {
		const [dach, fenster] = gewerkeListe();
		const p = projektAnlegen({ titel: 'Haus' });
		projektBudgetsSetzen(p.id, [{ gewerkId: dach.id, budgetCent: 1_000_000 }]);
		const a = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'A' }).id, dach.id);
		const b = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'B' }).id, dach.id);
		const c = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'C' }).id, fenster.id);
		firmaHinzufuegen(p.id, firmaAnlegen({ name: 'D' }).id, dach.id);
		angebotAnlegen(a, { bezeichnung: 'alt', bruttoCent: 1_300_000 });
		angebotAnlegen(a, { bezeichnung: 'neu', bruttoCent: 1_200_000 });
		angebotAnlegen(b, { bezeichnung: 'B', bruttoCent: 900_000, kriterien: { dauer: '3 Wochen' } });
		angebotAnlegen(c, { bezeichnung: 'C', bruttoCent: 500_000 });

		const { gruppen } = preisvergleich(p.id);
		const g = gruppen.find((x) => x.gewerkId === dach.id)!;
		expect(g.budgetCent).toBe(1_000_000);
		expect(g.angebote.map((x) => x.pf.firmaName)).toEqual(['B', 'A']);
		expect(g.angebote[0]).toMatchObject({
			guenstigst: true,
			differenzCent: 0,
			budgetDiffCent: -100_000
		});
		expect(g.angebote[0].kriterien).toEqual({ dauer: '3 Wochen' });
		expect(g.angebote[1].differenzCent).toBe(300_000);
		expect(g.angebote[1].differenzProzent).toBeCloseTo(33.33, 1);
		expect(g.angebote[1].budgetDiffProzent).toBeCloseTo(20, 5);
		expect(g.ohneAngebot.map((f) => f.firmaName)).toEqual(['D']);
		expect(gruppen.find((x) => x.gewerkId === fenster.id)!.budgetCent).toBeNull();
	});
});

describe('Hinweise', () => {
	beforeEach(() => useTestDb());

	it('meldet Nachfassen erst nach X Tagen ohne Antwort', () => {
		setEinstellung('erinnerung.nachfassenTage', 7);
		const p = projektAnlegen({ titel: 'Haus' });
		const alt = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'Alt' }).id, null);
		const neu = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'Neu' }).id, null);
		const beantwortet = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'Antwort' }).id, null);
		gesendet(alt, 8);
		gesendet(neu, 2);
		gesendet(beantwortet, 10);
		getDb()
			.update(projektFirma)
			.set({ letzteAntwortAm: new Date().toISOString() })
			.where(eq(projektFirma.id, beantwortet))
			.run();
		expect(nachfassenFaellig(p.id).map((f) => f.firmaName)).toEqual(['Alt']);
		expect(nachfassenFaellig(p.id)[0].tage).toBe(8);
	});

	it('meldet ablaufende Angebote', () => {
		const p = projektAnlegen({ titel: 'Haus' });
		const pf = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'A' }).id, null);
		angebotAnlegen(pf, { bezeichnung: 'x', bruttoCent: 100, gueltigBis: '2026-12-14' });
		expect(ablaufendeAngebote(undefined, 7, '2026-12-10')).toHaveLength(1);
		expect(ablaufendeAngebote(undefined, 3, '2026-12-10')).toHaveLength(0);
	});
});

describe('Suche', () => {
	beforeEach(() => useTestDb());

	it('baut sichere Abfragen', () => {
		expect(ftsAbfrage('dach "OR" müller*')).toBe('"dach"* "OR"* "müller"*');
		expect(ftsAbfrage('  ')).toBeNull();
	});

	it('findet Firmen, Kontakte, Projekte, Notizen und PDF-Text mit Hervorhebung', () => {
		const f = firmaAnlegen({ name: 'Müller Dachbau' });
		kontaktSpeichern(f.id, { anrede: 'frau', nachname: 'Schiefer', email: 'info@mueller-dach.de' });
		const p = projektAnlegen({ titel: 'Dachsanierung', beschreibung: 'Ziegel erneuern' });
		notizAnlegen({ projektId: p.id }, 'Gerüst <b>vorher</b> bestellen');
		const d = dateiSpeichern('angebot.pdf', Buffer.from('%PDF-1.4'), { mime: 'application/pdf' });
		projektAnhangHinzufuegen(p.id, d.id);
		dateiTextSetzen(d.id, 'Positionen: Zinkrinne 12 m');

		const firmen = suchen('muller');
		expect(firmen[0]).toMatchObject({ typ: 'firma', href: `/firmen/${f.id}` });
		expect(firmen[0].titel).toBe('<mark>Müller</mark> Dachbau');
		expect(suchen('schief')[0]).toMatchObject({ typ: 'kontakt', untertitel: 'Müller Dachbau' });
		expect(suchen('ziegel')[0]).toMatchObject({ typ: 'projekt', href: `/projekte/${p.id}` });
		const notiz = suchen('gerust')[0];
		expect(notiz.typ).toBe('notiz');
		expect(notiz.titel).toContain('&lt;b&gt;');
		expect(suchen('zinkrinne')[0]).toMatchObject({
			typ: 'datei',
			untertitel: 'Projekt-Anhang',
			href: `/projekte/${p.id}`
		});
	});
});

describe('Kalender', () => {
	beforeEach(() => useTestDb());

	it('prüft den Token und liefert einen gültigen Feed', () => {
		expect(kalenderTokenPruefen('irgendwas-irgendwas-123')).toBe(false);
		const token = kalenderTokenErzeugen();
		expect(kalenderTokenPruefen(token)).toBe(true);
		expect(getEinstellung('kalender.tokenHash')).not.toContain(token);
		const neu = kalenderTokenErzeugen();
		expect(kalenderTokenPruefen(token)).toBe(false);
		expect(kalenderTokenPruefen(neu)).toBe(true);

		const p = projektAnlegen({ titel: 'Haus, Dach; neu', antwortfrist: '2026-12-20' });
		const pf = firmaHinzufuegen(p.id, firmaAnlegen({ name: 'Dach A' }).id, null);
		terminAnlegen(pf, { art: 'besichtigung', beginn: '2026-12-15T10:00', ort: 'Baustelle' });
		aufgabeAnlegen(p.id, 'Pläne holen', '2026-12-18');
		const ics = kalenderFeed('https://app.test', new Date('2026-12-10T12:00:00Z'));
		expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
		expect(ics).toContain('SUMMARY:Besichtigung: Dach A');
		expect(ics).toContain('LOCATION:Baustelle');
		expect(ics).toContain(`URL:https://app.test/projekte/${p.id}/firmen/${pf}`);
		expect(ics).toContain('SUMMARY:Antwortfrist: Haus\\, Dach\\; neu');
		expect(ics).toContain('DTSTART;VALUE=DATE:20261220');
		expect(ics).toContain('SUMMARY:Aufgabe: Pläne holen');
		for (const zeile of ics.split('\r\n')) expect(Buffer.byteLength(zeile)).toBeLessThanOrEqual(75);
		expect(anstehendeTermine({ ab: '2026-12-01T00:00' })).toHaveLength(1);
	});
});

describe('Pushover', () => {
	const aufrufe: URLSearchParams[] = [];
	beforeEach(() => {
		useTestDb();
		setAppSecret('test-geheimnis-0123456789abcdef0123456789');
		aufrufe.length = 0;
		vi.stubGlobal(
			'fetch',
			vi.fn((_url: string, init: { body: URLSearchParams }) => {
				aufrufe.push(init.body);
				return Promise.resolve(new Response('{"status":1}', { status: 200 }));
			})
		);
	});
	afterEach(() => vi.unstubAllGlobals());

	it('sendet nur eingerichtet und für eingeschaltete Arten', async () => {
		expect(await benachrichtige('antwort', { titel: 'x', text: 'y' })).toBe(false);
		pushoverSpeichern({
			userKey: 'u-key',
			apiToken: 'a-token',
			arten: { antwort: true, eingang: false, unzustellbar: true, taeglich: true, stoerung: true },
			uhrzeit: '08:00'
		});
		expect(getEinstellung('pushover').userKey).not.toBe('u-key');
		expect(await benachrichtige('eingang', { titel: 'x', text: 'y' })).toBe(false);
		expect(await benachrichtige('antwort', { titel: 'Antwort', text: 'Hallo' })).toBe(true);
		expect(aufrufe).toHaveLength(1);
		expect(aufrufe[0].get('user')).toBe('u-key');
		expect(aufrufe[0].get('token')).toBe('a-token');
		expect(aufrufe[0].get('title')).toBe('Antwort');
	});

	it('sendet die Zusammenfassung einmal täglich ab der Uhrzeit', async () => {
		pushoverSpeichern({
			userKey: 'u',
			apiToken: 't',
			arten: { antwort: true, eingang: true, unzustellbar: true, taeglich: true, stoerung: true },
			uhrzeit: '08:00'
		});
		const p = projektAnlegen({ titel: 'Haus' });
		aufgabeAnlegen(p.id, 'Pläne holen', '2026-12-10');
		const frueh = new Date(2026, 11, 10, 7, 30);
		const spaeter = new Date(2026, 11, 10, 8, 5);
		expect(zusammenfassung(spaeter)).toContain('Pläne holen');
		await taeglicheZusammenfassung(frueh);
		expect(aufrufe).toHaveLength(0);
		await taeglicheZusammenfassung(spaeter);
		await taeglicheZusammenfassung(new Date(2026, 11, 10, 9, 0));
		expect(aufrufe).toHaveLength(1);
		expect(aufrufe[0].get('message')).toContain('Fällige Aufgaben (1)');
	});
});

describe('Kriterien pflegen', () => {
	beforeEach(() => useTestDb());

	it('behält bestehende Schlüssel, erzeugt neue eindeutig und übernimmt die Reihenfolge', () => {
		const alt = getEinstellung('angebot.kriterien');
		const neu = kriterienSpeichern([
			{ schluessel: null, name: 'Gewährleistung', typ: 'text' },
			{ schluessel: alt[0].schluessel, name: 'Start ab', typ: 'datum' },
			{ schluessel: null, name: '  ', typ: 'zahl' },
			{ schluessel: 'erfunden', name: 'Größe (m²)', typ: 'zahl' }
		]);
		expect(neu.map((k) => k.name)).toEqual(['Gewährleistung', 'Start ab', 'Größe (m²)']);
		expect(neu[1].schluessel).toBe(alt[0].schluessel);
		// „gewaehrleistung“ ist schon vergeben → eigener Schlüssel
		expect(neu[0].schluessel).toMatch(/^gewaehrleistung_\d$/);
		expect(neu[2].schluessel).toBe('groesse_m2');
		expect(new Set(neu.map((k) => k.schluessel)).size).toBe(3);
		expect(getEinstellung('angebot.kriterien')).toEqual(neu);
	});
});
