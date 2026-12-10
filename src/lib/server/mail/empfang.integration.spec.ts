import nodemailer from 'nodemailer';
import { beforeEach, describe, expect, it } from 'vitest';
import { firmaAnlegen, kontaktSpeichern } from '../services/firmen';
import { firmaHinzufuegen, projektAnlegen, projektFirmaHolen } from '../services/projekte';
import { useTestDb } from '../test/db';
import {
	MAIL_HOST,
	MIT_MAILSERVER,
	postfach,
	testAdresse,
	testKontoEinrichten,
	warteAuf
} from '../test/mailserver';
import { abrufen, eingangOffen } from './empfang';
import { inWarteschlange, verarbeiteWarteschlange } from './versand';
import { getDb } from '../db/instance';
import { mail } from '../db/schema';
import { and, eq } from 'drizzle-orm';

const smtp = () =>
	nodemailer.createTransport({ host: MAIL_HOST, port: 3025, secure: false, ignoreTLS: true });

async function anzahlIn(adresse: string): Promise<number> {
	return postfach(adresse, async (c) => {
		const s = await c.status('INBOX', { messages: true });
		return s ? (s.messages ?? 0) : 0;
	});
}

describe.skipIf(!MIT_MAILSERVER)('Abruf gegen GreenMail', () => {
	let ich: string;
	beforeEach(async () => {
		useTestDb();
		ich = testAdresse('ich');
		testKontoEinrichten(ich);
		await postfach(ich, async (c) => {
			await c.mailboxCreate('Sent').catch(() => undefined);
		});
	});

	it('holt Antworten ab, ordnet zu und verändert keine Flags', async () => {
		const p = projektAnlegen({ titel: 'Fenster' });
		const firmaAdresse = testAdresse('fenster');
		const f = firmaAnlegen({ name: 'Fenster AG' });
		kontaktSpeichern(f.id, { anrede: 'frau', nachname: 'Glas', email: firmaAdresse });
		const pf = firmaHinzufuegen(p.id, f.id, null);

		inWarteschlange([
			{
				projektFirmaId: pf,
				an: [firmaAdresse],
				betreff: 'Anfrage Fenster',
				html: '<p>Hallo</p>',
				anhangIds: [],
				art: 'anfrage'
			}
		]);
		await verarbeiteWarteschlange();
		const gesendet = () =>
			getDb()
				.select()
				.from(mail)
				.where(and(eq(mail.richtung, 'aus'), eq(mail.versandStatus, 'gesendet')))
				.get();
		await warteAuf(() => !!gesendet());
		const anfrage = gesendet()!;

		// Antwort der Firma, eine private Mail und eine Antwort von unbekannter Adresse
		await smtp().sendMail({
			from: firmaAdresse,
			to: ich,
			subject: 'AW: Anfrage Fenster',
			text: 'Angebot folgt',
			inReplyTo: anfrage.messageId,
			references: anfrage.messageId
		});
		await smtp().sendMail({ from: 'freund@gmail.com', to: ich, subject: 'Grillen?', text: 'Hi' });
		await smtp().sendMail({
			from: 'buero@gmail.com',
			to: ich,
			subject: 'AW: Anfrage Fenster',
			text: 'Rückfrage',
			inReplyTo: anfrage.messageId
		});
		await warteAuf(async () => (await anzahlIn(ich)) === 3);

		const r = await abrufen();
		expect(r).toMatchObject({ neu: 2, offen: 1 });
		expect(projektFirmaHolen(pf)!.statusRolle).toBe('antwort');
		expect(eingangOffen()).toHaveLength(1);

		// Zweiter Abruf findet nichts Neues
		expect(await abrufen()).toMatchObject({ neu: 0, offen: 0 });

		// Gelesen-Status bleibt unverändert
		const flags = await postfach(ich, async (c) => {
			const lock = await c.getMailboxLock('INBOX');
			try {
				const out: boolean[] = [];
				for await (const m of c.fetch('1:*', { flags: true }))
					out.push(m.flags?.has('\\Seen') ?? false);
				return out;
			} finally {
				lock.release();
			}
		});
		expect(flags).toEqual([false, false, false]);
	});
});
