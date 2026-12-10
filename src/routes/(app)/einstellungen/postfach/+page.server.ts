import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { f, leseFormular } from '#lib/server/form.js';
import {
	imapKonfiguriert,
	imapOrdner,
	mailKonto,
	mailKontoSpeichern,
	smtpKonfiguriert,
	smtpTesten
} from '#lib/server/mail/konto.js';
import { ampel, dienstStatus, meldeErfolg, meldeFehler } from '#lib/server/services/dienste.js';
import { getEinstellung, setEinstellung } from '#lib/server/services/einstellungen.js';
import { protokolliereFehler } from '#lib/server/services/protokoll.js';
import { abrufen } from '#lib/server/mail/empfang.js';
import type { Actions, PageServerLoad } from './$types';

const sicherheit = z.enum(['ssl', 'starttls', 'keine']);

const schema = z.object({
	absenderAdresse: z.string().trim().toLowerCase().pipe(z.email('Ungültige Absenderadresse')),
	imapHost: f.text(200),
	imapPort: f.int(1, 65535),
	imapSicherheit: sicherheit,
	imapBenutzer: f.text(200),
	imapPasswort: f.text(500),
	smtpHost: f.text(200),
	smtpPort: f.int(1, 65535),
	smtpSicherheit: sicherheit,
	smtpBenutzer: f.text(200),
	smtpPasswort: f.text(500),
	gesendetOrdner: f.text(200),
	gesendetAblegen: f.checkbox(),
	ordner: z
		.union([z.string(), z.array(z.string())])
		.optional()
		.transform((v) => (Array.isArray(v) ? v : v ? [v] : [])),
	abrufMinuten: f.int(1, 1440),
	versandPauseSekunden: f.int(0, 600),
	maxAnhangMB: f.int(1, 500),
	externeBilder: f.checkbox()
});

export const load: PageServerLoad = () => {
	const k = mailKonto();
	return {
		konto: {
			...k,
			imap: { ...k.imap, passwort: '', passwortGesetzt: !!k.imap.passwort },
			smtp: { ...k.smtp, passwort: '', passwortGesetzt: !!k.smtp.passwort }
		},
		abrufMinuten: getEinstellung('mail.abrufMinuten'),
		versandPauseSekunden: getEinstellung('mail.versandPauseSekunden'),
		maxAnhangMB: getEinstellung('mail.maxAnhangMB'),
		externeBilder: getEinstellung('mail.externeBilderErlauben'),
		letzterAbruf: getEinstellung('mail.letzterAbruf'),
		status: {
			imap: { ...dienstStatus('imap'), ampel: ampel(dienstStatus('imap'), imapKonfiguriert(k)) },
			smtp: { ...dienstStatus('smtp'), ampel: ampel(dienstStatus('smtp'), smtpKonfiguriert(k)) }
		}
	};
};

export const actions: Actions = {
	speichern: async ({ request }) => {
		const form = await leseFormular(request, schema);
		if (!form.ok) return form.antwort;
		const d = form.daten;
		mailKontoSpeichern({
			absenderAdresse: d.absenderAdresse,
			imap: {
				host: d.imapHost,
				port: d.imapPort,
				sicherheit: d.imapSicherheit,
				benutzer: d.imapBenutzer,
				passwort: d.imapPasswort
			},
			smtp: {
				host: d.smtpHost,
				port: d.smtpPort,
				sicherheit: d.smtpSicherheit,
				benutzer: d.smtpBenutzer,
				passwort: d.smtpPasswort
			},
			gesendetOrdner: d.gesendetOrdner,
			gesendetAblegen: d.gesendetAblegen,
			ordner: d.ordner.length ? d.ordner : mailKonto().ordner
		});
		setEinstellung('mail.abrufMinuten', d.abrufMinuten);
		setEinstellung('mail.versandPauseSekunden', d.versandPauseSekunden);
		setEinstellung('mail.maxAnhangMB', d.maxAnhangMB);
		setEinstellung('mail.externeBilderErlauben', d.externeBilder);
		return { meldung: 'Gespeichert.' };
	},
	smtpTesten: async () => {
		try {
			await smtpTesten();
			meldeErfolg('smtp');
			return { test: { dienst: 'smtp', ok: true, meldung: 'SMTP-Verbindung erfolgreich.' } };
		} catch (e) {
			meldeFehler('smtp', (e as Error).message);
			protokolliereFehler('smtp', 'Verbindungstest SMTP fehlgeschlagen', e);
			return fail(400, { test: { dienst: 'smtp', ok: false, meldung: (e as Error).message } });
		}
	},
	abrufen: async () => {
		try {
			const r = await abrufen();
			if (r.uebersprungen) {
				return fail(400, {
					test: { dienst: 'imap', ok: false, meldung: 'Das Postfach ist noch nicht eingerichtet.' }
				});
			}
			return {
				test: {
					dienst: 'imap',
					ok: true,
					meldung: r.neu
						? `${r.neu} neue Mail(s) übernommen${r.offen ? `, ${r.offen} im Eingang zum Zuordnen` : ''}.`
						: 'Abruf erfolgreich, keine neuen Mails.'
				}
			};
		} catch (e) {
			return fail(400, {
				test: {
					dienst: 'imap',
					ok: false,
					meldung: `Abruf fehlgeschlagen: ${(e as Error).message}`
				}
			});
		}
	},
	imapTesten: async () => {
		try {
			const ordner = await imapOrdner();
			meldeErfolg('imap');
			return {
				test: {
					dienst: 'imap',
					ok: true,
					meldung: `IMAP-Verbindung erfolgreich, ${ordner.length} Ordner gefunden.`
				},
				ordner
			};
		} catch (e) {
			meldeFehler('imap', (e as Error).message);
			protokolliereFehler('imap', 'Verbindungstest IMAP fehlgeschlagen', e);
			return fail(400, { test: { dienst: 'imap', ok: false, meldung: (e as Error).message } });
		}
	}
};
