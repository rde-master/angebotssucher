import net from 'node:net';
import { beforeEach, describe, expect, it } from 'vitest';
import { setAppSecret } from '../geheimnis';
import { ampel, dienstStatus } from '../services/dienste';
import { protokollEintraege } from '../services/protokoll';
import { useTestDb } from '../test/db';
import { abrufen } from './empfang';
import { mailKontoSpeichern } from './konto';

/** Ein Port, auf dem sicher niemand lauscht (kurz belegt und wieder freigegeben). */
async function freierPort(): Promise<number> {
	const server = net.createServer();
	await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
	const port = (server.address() as net.AddressInfo).port;
	await new Promise<void>((r) => server.close(() => r()));
	return port;
}

describe('Gestörter Postfach-Abruf', () => {
	beforeEach(() => {
		useTestDb();
		setAppSecret('stoerungstest-geheimnis-0123456789abcdef');
	});

	it('meldet den Fehler im Verbindungsstatus und im Fehlerprotokoll, ohne Passwort', async () => {
		const port = await freierPort();
		mailKontoSpeichern({
			imap: {
				host: '127.0.0.1',
				port,
				sicherheit: 'keine',
				benutzer: 'ich@test.local',
				passwort: 'streng-geheim-123'
			},
			smtp: { host: '127.0.0.1', port, sicherheit: 'keine', benutzer: '', passwort: '' },
			absenderAdresse: 'ich@test.local',
			ordner: ['INBOX'],
			gesendetOrdner: '',
			gesendetAblegen: false
		});

		await expect(abrufen()).rejects.toThrow();
		await expect(abrufen()).rejects.toThrow();
		const s = dienstStatus('imap');
		expect(s.fehlversuche).toBe(2);
		expect(s.fehlermeldung).toBeTruthy();
		expect(ampel(s, true)).toBe('fehler');

		const eintraege = protokollEintraege({ bereich: 'imap' });
		expect(eintraege.length).toBeGreaterThanOrEqual(2);
		expect(JSON.stringify(eintraege)).not.toContain('streng-geheim-123');
	});
});
