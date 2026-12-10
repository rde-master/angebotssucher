import { ImapFlow } from 'imapflow';
import { setAppSecret } from '../geheimnis';
import { mailKontoSpeichern } from '../mail/konto';
import { setEinstellung } from '../services/einstellungen';

/** Integrationstests mit Mailserver laufen nur mit MAIL_TEST=1 (GreenMail aus docker-compose.test.yml). */
export const MIT_MAILSERVER = process.env.MAIL_TEST === '1';
export const MAIL_HOST = process.env.MAIL_TEST_HOST ?? '127.0.0.1';

let zaehler = 0;

/** Eindeutige Adresse je Testlauf, damit sich Postfächer nicht in die Quere kommen. */
export function testAdresse(name: string): string {
	zaehler++;
	return `${name}-${Date.now()}-${zaehler}@test.local`;
}

export function testKontoEinrichten(absender: string) {
	setAppSecret('integrationstest-geheimnis-0123456789abcdef');
	mailKontoSpeichern({
		imap: {
			host: MAIL_HOST,
			port: 3143,
			sicherheit: 'keine',
			benutzer: absender,
			passwort: 'geheim'
		},
		smtp: { host: MAIL_HOST, port: 3025, sicherheit: 'keine', benutzer: '', passwort: '' },
		absenderAdresse: absender,
		ordner: ['INBOX'],
		gesendetOrdner: 'Sent',
		gesendetAblegen: true
	});
	setEinstellung('mail.versandPauseSekunden', 0);
	setEinstellung('absender', {
		name: 'Erika Test',
		anschrift: 'Testweg 1',
		telefon: '0123',
		anzeigename: 'Erika Test'
	});
}

export async function postfach<T>(adresse: string, fn: (c: ImapFlow) => Promise<T>): Promise<T> {
	const c = new ImapFlow({
		host: MAIL_HOST,
		port: 3143,
		secure: false,
		doSTARTTLS: false,
		auth: { user: adresse, pass: 'geheim' },
		logger: false
	});
	await c.connect();
	try {
		return await fn(c);
	} finally {
		await c.logout();
	}
}

export async function betreffe(adresse: string, ordner = 'INBOX'): Promise<string[]> {
	return postfach(adresse, async (c) => {
		const lock = await c.getMailboxLock(ordner);
		try {
			const out: string[] = [];
			for await (const m of c.fetch('1:*', { envelope: true })) out.push(m.envelope?.subject ?? '');
			return out;
		} catch {
			return [];
		} finally {
			lock.release();
		}
	});
}

/** Wartet, bis `pruefe` true liefert (Mails kommen asynchron an). */
export async function warteAuf(pruefe: () => boolean | Promise<boolean>, ms = 5000) {
	const ende = Date.now() + ms;
	while (Date.now() < ende) {
		if (await pruefe()) return;
		await new Promise((r) => setTimeout(r, 200));
	}
	throw new Error('Zeitüberschreitung beim Warten');
}
