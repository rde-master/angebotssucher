import { eq } from 'drizzle-orm';
import MailComposer from 'nodemailer/lib/mail-composer';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDb } from '../db/instance';
import { kontakt, mail, mailAnhang, projekt, projektFirma } from '../db/schema';
import { firmaAnlegen, kontaktSpeichern } from '../services/firmen';
import {
	firmaHinzufuegen,
	projektAnlegen,
	projektFirmaHolen,
	projektStatusSetzen,
	statusAutomatik
} from '../services/projekte';
import { useTestDb } from '../test/db';
import { eingangOffen, mailZuordnen, verarbeiteEingang } from './empfang';

type RohMail = {
	von: string;
	betreff?: string;
	text?: string;
	html?: string;
	inReplyTo?: string;
	headers?: Record<string, string>;
	anhang?: { name: string; inhalt: string; mime: string };
	datum?: Date;
	messageId?: string;
};

let zaehler = 0;
function roh(m: RohMail): Promise<Buffer> {
	zaehler++;
	const c = new MailComposer({
		from: m.von,
		to: 'ich@meine-firma.de',
		subject: m.betreff ?? 'AW: Anfrage',
		text: m.text ?? 'Hallo, anbei unser Angebot.',
		html: m.html,
		inReplyTo: m.inReplyTo,
		references: m.inReplyTo,
		messageId: m.messageId ?? `<test-${zaehler}-${Date.now()}@extern.test>`,
		date: m.datum ?? new Date(),
		headers: m.headers,
		attachments: m.anhang
			? [{ filename: m.anhang.name, content: m.anhang.inhalt, contentType: m.anhang.mime }]
			: []
	});
	return new Promise((res, rej) => c.compile().build((e, b) => (e ? rej(e) : res(b))));
}

const VOR_EINER_STUNDE = () => new Date(Date.now() - 3_600_000).toISOString();
const VOR_EINER_SEKUNDE = () => new Date(Date.now() - 1000);

/** Simuliert eine gesendete Anfrage: App-Mail, Anfragedatum, Status „Angefragt“. */
function angefragt(pfId: number, messageId: string) {
	const db = getDb();
	const pf = projektFirmaHolen(pfId)!;
	db.insert(mail)
		.values({
			richtung: 'aus',
			projektId: pf.projektId,
			projektFirmaId: pf.id,
			firmaId: pf.firmaId,
			messageId,
			von: 'ich@meine-firma.de',
			an: ['x@y.de'],
			betreff: 'Anfrage',
			art: 'anfrage',
			versandStatus: 'gesendet',
			datum: VOR_EINER_STUNDE()
		})
		.run();
	db.update(projektFirma)
		.set({ angefragtAm: VOR_EINER_STUNDE() })
		.where(eq(projektFirma.id, pfId))
		.run();
	db.update(projekt)
		.set({ ersterVersandAm: VOR_EINER_STUNDE() })
		.where(eq(projekt.id, pf.projektId))
		.run();
	statusAutomatik(pfId, 'angefragt');
}

describe('Empfang und Zuordnung', () => {
	let pfA: number;
	let projektId: number;
	let firmaA: number;

	beforeEach(() => {
		useTestDb();
		const p = projektAnlegen({ titel: 'Dach' });
		projektId = p.id;
		const f = firmaAnlegen({ name: 'Dach A GmbH' });
		firmaA = f.id;
		kontaktSpeichern(f.id, { anrede: 'herr', nachname: 'Alt', email: 'alt@dach-a.de' });
		pfA = firmaHinzufuegen(p.id, f.id, null);
		angefragt(pfA, '<anfrage-a.as@meine-firma.de>');
	});

	it('ordnet die Antwort eines Kontakts zu, setzt Status und speichert Anhänge', async () => {
		const r = await verarbeiteEingang(
			await roh({
				von: 'Herr Alt <alt@dach-a.de>',
				anhang: { name: 'angebot.pdf', inhalt: '%PDF-1.4 x', mime: 'application/pdf' }
			})
		);
		expect(r).toMatchObject({ status: 'gespeichert', zuordnung: 'automatisch' });
		const pf = projektFirmaHolen(pfA)!;
		expect(pf.statusRolle).toBe('antwort');
		expect(pf.letzteAntwortAm).not.toBeNull();
		const id = r.status === 'gespeichert' ? r.mailId : 0;
		expect(getDb().select().from(mailAnhang).where(eq(mailAnhang.mailId, id)).all()).toHaveLength(
			1
		);
	});

	it('erkennt Kollegen über die Firmendomain', async () => {
		const r = await verarbeiteEingang(await roh({ von: 'neu@dach-a.de' }));
		expect(r).toMatchObject({ status: 'gespeichert', zuordnung: 'automatisch' });
	});

	it('ignoriert fremde Mails ohne Bezug und speichert nichts', async () => {
		const r = await verarbeiteEingang(await roh({ von: 'freund@gmail.com', betreff: 'Grillen?' }));
		expect(r.status).toBe('ignoriert');
		expect(getDb().select().from(mail).where(eq(mail.richtung, 'ein')).all()).toHaveLength(0);
	});

	it('legt Antworten unbekannter Absender in den Eingang; Zuordnen speichert den Kontakt', async () => {
		const r = await verarbeiteEingang(
			await roh({ von: 'Max Meier <meier@gmail.com>', inReplyTo: '<anfrage-a.as@meine-firma.de>' })
		);
		expect(r).toMatchObject({ status: 'gespeichert', zuordnung: 'offen' });
		expect(eingangOffen()).toHaveLength(1);
		expect(projektFirmaHolen(pfA)!.statusRolle).toBe('angefragt');

		mailZuordnen(eingangOffen()[0].id, pfA, { absenderAlsKontakt: true });
		expect(eingangOffen()).toHaveLength(0);
		expect(projektFirmaHolen(pfA)!.statusRolle).toBe('antwort');
		const k = getDb().select().from(kontakt).where(eq(kontakt.email, 'meier@gmail.com')).get();
		expect(k).toMatchObject({ firmaId: firmaA, vorname: 'Max', nachname: 'Meier' });
	});

	it('entscheidet bei mehreren aktiven Projekten über die Header', async () => {
		const p2 = projektAnlegen({ titel: 'Garage' });
		const pf2 = firmaHinzufuegen(p2.id, firmaA, null);
		angefragt(pf2, '<anfrage-garage.as@meine-firma.de>');

		const ohne = await verarbeiteEingang(await roh({ von: 'alt@dach-a.de' }));
		expect(ohne).toMatchObject({ zuordnung: 'offen' });

		const mit = await verarbeiteEingang(
			await roh({ von: 'alt@dach-a.de', inReplyTo: '<anfrage-garage.as@meine-firma.de>' })
		);
		expect(mit).toMatchObject({ zuordnung: 'automatisch' });
		const id = mit.status === 'gespeichert' ? mit.mailId : 0;
		expect(getDb().select().from(mail).where(eq(mail.id, id)).get()?.projektFirmaId).toBe(pf2);
	});

	it('markiert Abwesenheitsnotizen, ohne den Status zu ändern', async () => {
		const r = await verarbeiteEingang(
			await roh({
				von: 'alt@dach-a.de',
				betreff: 'Automatische Antwort: Anfrage',
				text: 'Ich bin bis zum 15.01.2027 nicht im Büro.',
				headers: { 'Auto-Submitted': 'auto-replied' }
			})
		);
		const id = r.status === 'gespeichert' ? r.mailId : 0;
		const m = getDb().select().from(mail).where(eq(mail.id, id)).get()!;
		expect(m.automatisch).toBe(true);
		expect(m.rueckkehrAm).toBe('2027-01-15');
		expect(projektFirmaHolen(pfA)!.statusRolle).toBe('angefragt');
	});

	it('erkennt unzustellbare Mails und markiert die Firma', async () => {
		const dsn = Buffer.from(
			[
				'From: Mail Delivery System <MAILER-DAEMON@mx.meine-firma.de>',
				'To: ich@meine-firma.de',
				'Subject: Undelivered Mail Returned to Sender',
				`Message-ID: <bounce-${Date.now()}@mx.meine-firma.de>`,
				`Date: ${new Date().toUTCString()}`,
				'MIME-Version: 1.0',
				'Content-Type: multipart/report; report-type=delivery-status; boundary="GRENZE"',
				'',
				'--GRENZE',
				'Content-Type: text/plain',
				'',
				'Die Mail konnte nicht zugestellt werden.',
				'--GRENZE',
				'Content-Type: message/delivery-status',
				'',
				'Final-Recipient: rfc822; falsch@dach-a.de',
				'Action: failed',
				'Status: 5.1.1',
				'Diagnostic-Code: smtp; 550 5.1.1 User unknown',
				'--GRENZE',
				'Content-Type: text/rfc822-headers',
				'',
				'Message-ID: <anfrage-a.as@meine-firma.de>',
				'Subject: Anfrage',
				'--GRENZE--',
				''
			].join('\r\n')
		);
		const r = await verarbeiteEingang(dsn);
		expect(r).toMatchObject({ status: 'gespeichert', unzustellbar: true });
		const pf = projektFirmaHolen(pfA)!;
		expect(pf.unzustellbar).toMatchObject({ adresse: 'falsch@dach-a.de' });
		expect(pf.unzustellbar?.grund).toContain('User unknown');
		expect(pf.statusRolle).toBe('angefragt');
	});

	it('speichert jede Mail nur einmal', async () => {
		const daten = await roh({ von: 'alt@dach-a.de', messageId: '<einmalig@dach-a.de>' });
		expect((await verarbeiteEingang(daten)).status).toBe('gespeichert');
		expect((await verarbeiteEingang(daten)).status).toBe('doppelt');
	});

	it('akzeptiert sekundengenaue Eingangszeiten kurz nach dem Versand', async () => {
		getDb().update(projekt).set({ ersterVersandAm: new Date().toISOString() }).run();
		const r = await verarbeiteEingang(await roh({ von: 'alt@dach-a.de' }), {
			eingang: VOR_EINER_SEKUNDE()
		});
		expect(r).toMatchObject({ status: 'gespeichert' });
	});

	it('ignoriert Mails zu archivierten Projekten und vor dem ersten Versand', async () => {
		const alt = await verarbeiteEingang(
			await roh({ von: 'alt@dach-a.de', datum: new Date(Date.now() - 86_400_000) })
		);
		expect(alt.status).toBe('ignoriert');
		projektStatusSetzen(projektId, 'archiviert');
		const r = await verarbeiteEingang(await roh({ von: 'alt@dach-a.de' }));
		expect(r.status).toBe('ignoriert');
	});

	it('bereinigt HTML-Mails', async () => {
		const r = await verarbeiteEingang(
			await roh({
				von: 'alt@dach-a.de',
				html: '<p onclick="x()">Hallo<script>alert(1)</script></p><img src="https://tracker.test/p.gif">'
			})
		);
		const id = r.status === 'gespeichert' ? r.mailId : 0;
		const html = getDb().select().from(mail).where(eq(mail.id, id)).get()!.html!;
		expect(html).not.toContain('script');
		expect(html).not.toContain('onclick');
		expect(html).toContain('Hallo');
	});
});
