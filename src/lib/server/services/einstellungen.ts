import { eq } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { einstellung } from '../db/schema';

export type Sicherheit = 'ssl' | 'starttls' | 'keine';

export type ServerZugang = {
	host: string;
	port: number;
	sicherheit: Sicherheit;
	benutzer: string;
	/** AES-verschlüsselt (siehe geheimnis.ts), leer = nicht gesetzt */
	passwort: string;
};

export type MailKonto = {
	imap: ServerZugang;
	smtp: ServerZugang;
	absenderAdresse: string;
	/** IMAP-Ordner, die nach Antworten durchsucht werden */
	ordner: string[];
	gesendetOrdner: string;
	gesendetAblegen: boolean;
};

export type DienstStatus = {
	letzterErfolg: string | null;
	letzterFehler: string | null;
	fehlermeldung: string | null;
	fehlerSeit: string | null;
	fehlversuche: number;
	hinweisGesendet: boolean;
};

const leererDienst: DienstStatus = {
	letzterErfolg: null,
	letzterFehler: null,
	fehlermeldung: null,
	fehlerSeit: null,
	fehlversuche: 0,
	hinweisGesendet: false
};

/** Alle Einstellungen mit Standardwerten. Neue Einstellungen nur hier ergänzen. */
export const STANDARD_EINSTELLUNGEN = {
	'mail.konto': {
		imap: { host: '', port: 993, sicherheit: 'ssl', benutzer: '', passwort: '' },
		smtp: { host: '', port: 465, sicherheit: 'ssl', benutzer: '', passwort: '' },
		absenderAdresse: '',
		ordner: ['INBOX'],
		gesendetOrdner: '',
		gesendetAblegen: true
	} as MailKonto,
	'mail.abrufMinuten': 5,
	/** Abrufstand je IMAP-Ordner (UIDVALIDITY und zuletzt gesehene UID) */
	'mail.abrufStand': {} as Record<string, { uidValidity: string; letzteUid: number }>,
	/** Zeitpunkt des letzten Abrufs (auch ohne neue Mails) */
	'mail.letzterAbruf': null as string | null,
	'mail.versandPauseSekunden': 5,
	'mail.maxAnhangMB': 20,
	'mail.externeBilderErlauben': false,
	absender: { name: '', anschrift: '', telefon: '', anzeigename: '' },
	'signatur.html': '',
	'dienst.imap': leererDienst,
	'dienst.smtp': leererDienst,
	'dienst.pushover': leererDienst,
	'login.maxVersuche': 5,
	'login.sperrMinuten': 15,
	'app.zuletztGeseheneVersion': '',
	/** Freemail-Domains: dort zählt nur die exakte Adresse, nie die Domain */
	'mail.freieDomains': [
		'gmail.com',
		'googlemail.com',
		'web.de',
		'gmx.de',
		'gmx.net',
		'gmx.at',
		'gmx.ch',
		't-online.de',
		'outlook.com',
		'outlook.de',
		'hotmail.com',
		'hotmail.de',
		'live.com',
		'live.de',
		'msn.com',
		'yahoo.com',
		'yahoo.de',
		'icloud.com',
		'me.com',
		'mac.com',
		'aol.com',
		'freenet.de',
		'arcor.de',
		'posteo.de',
		'mailbox.org',
		'online.de',
		'email.de',
		'vodafone.de',
		'kabelmail.de',
		'protonmail.com',
		'proton.me'
	] as string[]
};

export type EinstellungSchluessel = keyof typeof STANDARD_EINSTELLUNGEN;
export type EinstellungWert<K extends EinstellungSchluessel> = (typeof STANDARD_EINSTELLUNGEN)[K];

export function getEinstellung<K extends EinstellungSchluessel>(key: K): EinstellungWert<K> {
	const row = getDb().select().from(einstellung).where(eq(einstellung.schluessel, key)).get();
	return row ? (row.wert as EinstellungWert<K>) : STANDARD_EINSTELLUNGEN[key];
}

export function setEinstellung<K extends EinstellungSchluessel>(key: K, wert: EinstellungWert<K>) {
	getDb()
		.insert(einstellung)
		.values({ schluessel: key, wert })
		.onConflictDoUpdate({
			target: einstellung.schluessel,
			set: { wert, aktualisiertAm: new Date().toISOString() }
		})
		.run();
}
