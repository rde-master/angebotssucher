import { eq } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { einstellung } from '../db/schema';

/** Alle Einstellungen mit Standardwerten. Neue Einstellungen nur hier ergänzen. */
export const STANDARD_EINSTELLUNGEN = {
	'login.maxVersuche': 5,
	'login.sperrMinuten': 15,
	'app.zuletztGeseheneVersion': ''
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
