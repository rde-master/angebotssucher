import { randomUUID } from 'node:crypto';
import MailComposer from 'nodemailer/lib/mail-composer';
import { htmlZuText, mailDokument } from './html';

export type Anhang = { name: string; inhalt: Buffer; mime: string };

export type MailEntwurf = {
	vonAdresse: string;
	vonName?: string | null;
	an: string[];
	betreff: string;
	html: string;
	anhaenge?: Anhang[];
	messageId: string;
	inReplyTo?: string | null;
	referenzen?: string | null;
	datum?: Date;
};

/** Neue, weltweit eindeutige Message-ID mit der Domain der Absenderadresse. */
export function neueMessageId(absender: string): string {
	const domain = absender.split('@')[1]?.toLowerCase() || 'angebotssucher.local';
	return `<${randomUUID()}.as@${domain}>`;
}

/** Baut die vollständige Mail (RFC 822) als Buffer – für SMTP und IMAP-APPEND. */
export async function baueMail(m: MailEntwurf): Promise<Buffer> {
	const composer = new MailComposer({
		from: m.vonName ? { name: m.vonName, address: m.vonAdresse } : m.vonAdresse,
		to: m.an,
		subject: m.betreff,
		html: mailDokument(m.html),
		text: htmlZuText(m.html),
		messageId: m.messageId,
		inReplyTo: m.inReplyTo ?? undefined,
		references: m.referenzen ?? undefined,
		date: m.datum ?? new Date(),
		attachments: (m.anhaenge ?? []).map((a) => ({
			filename: a.name,
			content: a.inhalt,
			contentType: a.mime
		})),
		headers: { 'X-Mailer': 'Angebotssucher' }
	});
	return new Promise((resolve, reject) => {
		composer.compile().build((err, msg) => (err ? reject(err) : resolve(msg)));
	});
}
