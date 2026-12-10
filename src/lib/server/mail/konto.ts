import { ImapFlow } from 'imapflow';
import nodemailer from 'nodemailer';
import { entschluesseln, verschluesseln } from '../geheimnis';
import {
	getEinstellung,
	setEinstellung,
	type MailKonto,
	type ServerZugang
} from '../services/einstellungen';

export function mailKonto(): MailKonto {
	return getEinstellung('mail.konto');
}

export function smtpKonfiguriert(k = mailKonto()): boolean {
	return !!k.smtp.host && !!k.absenderAdresse;
}

export function imapKonfiguriert(k = mailKonto()): boolean {
	return !!k.imap.host && !!k.imap.benutzer;
}

function passwort(z: ServerZugang): string {
	if (!z.passwort) return '';
	try {
		return entschluesseln(z.passwort);
	} catch {
		throw new Error(
			'Das gespeicherte Passwort lässt sich nicht entschlüsseln (wurde APP_SECRET geändert?). Bitte neu eingeben.'
		);
	}
}

/** Speichert das Konto. Leere Passwortfelder behalten das bisherige Passwort. */
export function mailKontoSpeichern(
	neu: Omit<MailKonto, 'imap' | 'smtp'> & {
		imap: Omit<ServerZugang, 'passwort'> & { passwort?: string };
		smtp: Omit<ServerZugang, 'passwort'> & { passwort?: string };
	}
) {
	const alt = mailKonto();
	setEinstellung('mail.konto', {
		...neu,
		imap: {
			...neu.imap,
			passwort: neu.imap.passwort ? verschluesseln(neu.imap.passwort) : alt.imap.passwort
		},
		smtp: {
			...neu.smtp,
			passwort: neu.smtp.passwort ? verschluesseln(neu.smtp.passwort) : alt.smtp.passwort
		}
	});
}

export function smtpTransport(k = mailKonto()) {
	const z = k.smtp;
	return nodemailer.createTransport({
		host: z.host,
		port: z.port,
		secure: z.sicherheit === 'ssl',
		requireTLS: z.sicherheit === 'starttls',
		ignoreTLS: z.sicherheit === 'keine',
		auth: z.benutzer ? { user: z.benutzer, pass: passwort(z) } : undefined,
		connectionTimeout: 20_000,
		greetingTimeout: 15_000,
		socketTimeout: 60_000
	});
}

export function imapClient(k = mailKonto()): ImapFlow {
	const z = k.imap;
	return new ImapFlow({
		host: z.host,
		port: z.port,
		secure: z.sicherheit === 'ssl',
		doSTARTTLS: z.sicherheit === 'starttls' ? true : z.sicherheit === 'keine' ? false : undefined,
		auth: { user: z.benutzer, pass: passwort(z) },
		logger: false,
		connectionTimeout: 20_000,
		greetingTimeout: 15_000,
		socketTimeout: 120_000,
		disableAutoIdle: true,
		emitLogs: false
	});
}

/** Öffnet eine IMAP-Verbindung, führt `fn` aus und schließt sie wieder. */
export async function mitImap<T>(
	fn: (client: ImapFlow) => Promise<T>,
	k = mailKonto()
): Promise<T> {
	const client = imapClient(k);
	client.on('error', () => {
		/* Fehler werden über die Promises gemeldet */
	});
	await client.connect();
	try {
		return await fn(client);
	} finally {
		await client.logout().catch(() => client.close());
	}
}

export type Ordner = { pfad: string; name: string; spezial: string | null };

export async function imapOrdner(k = mailKonto()): Promise<Ordner[]> {
	return mitImap(async (client) => {
		const liste = await client.list();
		return liste
			.filter((o) => !o.flags.has('\\Noselect'))
			.map((o) => ({ pfad: o.path, name: o.name, spezial: o.specialUse ?? null }))
			.sort((a, b) => a.pfad.localeCompare(b.pfad));
	}, k);
}

/** Ermittelt den „Gesendet“-Ordner (Einstellung oder \\Sent-Markierung). */
export async function gesendetOrdnerErmitteln(
	client: ImapFlow,
	k = mailKonto()
): Promise<string | null> {
	if (k.gesendetOrdner) return k.gesendetOrdner;
	const liste = await client.list();
	const sent = liste.find((o) => o.specialUse === '\\Sent');
	if (sent) return sent.path;
	const name = liste.find((o) =>
		/^(sent|gesendet|gesendete( objekte| elemente)?|sent items|sent messages)$/i.test(o.name)
	);
	return name?.path ?? null;
}

export async function smtpTesten(k = mailKonto()) {
	await smtpTransport(k).verify();
}
