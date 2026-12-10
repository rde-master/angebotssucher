import { eq } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { einstellung } from '../db/schema';

/** Alle Einstellungen mit Standardwerten. Neue Einstellungen nur hier ergänzen. */
export const STANDARD_EINSTELLUNGEN = {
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
