import { beforeEach, describe, expect, it } from 'vitest';
import { useTestDb } from '../test/db';
import { abmelden, anmelden, benutzerAnlegen, hatBenutzer, sitzungPruefen } from './auth';
import { setEinstellung } from './einstellungen';

beforeEach(() => {
	useTestDb();
});

describe('Einrichtung', () => {
	it('legt genau einen Benutzer an', async () => {
		expect(hatBenutzer()).toBe(false);
		await benutzerAnlegen('ich', 'sehr-geheim-1');
		expect(hatBenutzer()).toBe(true);
		await expect(benutzerAnlegen('zweiter', 'sehr-geheim-2')).rejects.toThrow(/bereits/);
	});
	it('verlangt ein ausreichend langes Passwort', async () => {
		await expect(benutzerAnlegen('ich', 'kurz')).rejects.toThrow(/mindestens/);
	});
});

describe('Anmeldung', () => {
	beforeEach(async () => {
		await benutzerAnlegen('Ich', 'sehr-geheim-1');
	});

	it('meldet mit richtigen Daten an und erzeugt eine Sitzung', async () => {
		const result = await anmelden('ich', 'sehr-geheim-1');
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(sitzungPruefen(result.token)?.benutzer.benutzername).toBe('Ich');
		abmelden(result.token);
		expect(sitzungPruefen(result.token)).toBeNull();
	});

	it('sperrt nach zu vielen Fehlversuchen', async () => {
		setEinstellung('login.maxVersuche', 3);
		const now = new Date('2026-12-10T10:00:00Z');
		expect(await anmelden('ich', 'falsch', now)).toMatchObject({ grund: 'falsch', verbleibend: 2 });
		expect(await anmelden('jemand', 'falsch', now)).toMatchObject({
			grund: 'falsch',
			verbleibend: 1
		});
		expect(await anmelden('ich', 'falsch', now)).toMatchObject({ grund: 'gesperrt' });
		// Auch das richtige Passwort hilft während der Sperre nicht
		expect(await anmelden('ich', 'sehr-geheim-1', now)).toMatchObject({ grund: 'gesperrt' });
		// Nach 15 Minuten wieder möglich
		const later = new Date(now.getTime() + 16 * 60_000);
		expect((await anmelden('ich', 'sehr-geheim-1', later)).ok).toBe(true);
	});

	it('lässt abgelaufene Sitzungen nicht zu', async () => {
		const now = new Date('2026-01-01T00:00:00Z');
		const result = await anmelden('ich', 'sehr-geheim-1', now);
		if (!result.ok) throw new Error('Anmeldung fehlgeschlagen');
		expect(sitzungPruefen(result.token, new Date('2026-03-01T00:00:00Z'))).toBeNull();
	});
});
