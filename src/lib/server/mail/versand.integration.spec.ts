import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { mail } from '../db/schema';
import { firmaAnlegen, kontaktSpeichern } from '../services/firmen';
import { firmaHinzufuegen, projektAnlegen, projektFirmaHolen } from '../services/projekte';
import { useTestDb } from '../test/db';
import {
	betreffe,
	MIT_MAILSERVER,
	postfach,
	testAdresse,
	testKontoEinrichten,
	warteAuf
} from '../test/mailserver';
import { dateiSpeichern } from '../services/dateien';
import { setEinstellung } from '../services/einstellungen';
import { fortschritt, inWarteschlange, testversand, verarbeiteWarteschlange } from './versand';

describe.skipIf(!MIT_MAILSERVER)('Versand gegen GreenMail', () => {
	let ich: string;
	beforeEach(async () => {
		useTestDb();
		ich = testAdresse('ich');
		testKontoEinrichten(ich);
		await postfach(ich, async (c) => {
			await c.mailboxCreate('Sent').catch(() => undefined);
		});
	});

	it('versendet je Firma eine eigene Mail, setzt Status und legt in „Gesendet“ ab', async () => {
		const p = projektAnlegen({ titel: 'Dach' });
		const empfaenger: string[] = [];
		const pfs: number[] = [];
		for (const name of ['A', 'B', 'C']) {
			const adresse = testAdresse(`firma-${name.toLowerCase()}`);
			empfaenger.push(adresse);
			const f = firmaAnlegen({ name: `Firma ${name}` });
			kontaktSpeichern(f.id, { anrede: 'keine', email: adresse, nachname: name });
			pfs.push(firmaHinzufuegen(p.id, f.id, null));
		}
		const pdf = dateiSpeichern('plan.pdf', Buffer.from('%PDF-1.4 test'), {
			mime: 'application/pdf'
		});
		const gruppe = inWarteschlange(
			pfs.map((id, i) => ({
				projektFirmaId: id,
				an: [empfaenger[i]],
				betreff: `Anfrage Dach ${i}`,
				html: '<p>Hallo</p>',
				anhangIds: [pdf.id],
				art: 'anfrage' as const
			}))
		);
		await verarbeiteWarteschlange();
		await warteAuf(() => fortschritt(gruppe).gesendet === 3);
		expect(fortschritt(gruppe)).toMatchObject({ gesamt: 3, gesendet: 3, fehler: 0, offen: 0 });

		for (let i = 0; i < 3; i++) {
			await warteAuf(async () => (await betreffe(empfaenger[i])).includes(`Anfrage Dach ${i}`));
			const pf = projektFirmaHolen(pfs[i])!;
			expect(pf.statusRolle).toBe('angefragt');
			expect(pf.angefragtAm).not.toBeNull();
		}
		await warteAuf(async () => (await betreffe(ich, 'Sent')).length === 3);
	});

	it('hält zwischen zwei Mails die eingestellte Versandpause ein', async () => {
		setEinstellung('mail.versandPauseSekunden', 2);
		const p = projektAnlegen({ titel: 'Pause' });
		const pfs: number[] = [];
		const adressen: string[] = [];
		for (const name of ['X', 'Y']) {
			const adresse = testAdresse(`pause-${name.toLowerCase()}`);
			adressen.push(adresse);
			const f = firmaAnlegen({ name: `Pause ${name}` });
			kontaktSpeichern(f.id, { anrede: 'keine', email: adresse, nachname: name });
			pfs.push(firmaHinzufuegen(p.id, f.id, null));
		}
		const gruppe = inWarteschlange(
			pfs.map((id, i) => ({
				projektFirmaId: id,
				an: [adressen[i]],
				betreff: `Pause ${i}`,
				html: '<p>Hallo</p>',
				anhangIds: [],
				art: 'anfrage' as const
			}))
		);
		const start = Date.now();
		await verarbeiteWarteschlange();
		await warteAuf(() => fortschritt(gruppe).gesendet === 2, 15_000);
		expect(Date.now() - start).toBeGreaterThanOrEqual(2000);
	});

	it('Testversand geht mit [TEST] an mich und erscheint nicht im Verlauf', async () => {
		await testversand('Meine Vorlage', '<p>Test</p>', []);
		await warteAuf(async () => (await betreffe(ich)).includes('[TEST] Meine Vorlage'));
		const { getDb } = await import('../db/instance');
		expect(getDb().select().from(mail).where(eq(mail.richtung, 'aus')).all()).toHaveLength(0);
	});
});
