import { eq, lt } from 'drizzle-orm';
import { hashPassword, randomToken, sha256, verifyPassword } from '../crypto';
import { getDb } from '../db/instance';
import { benutzer, sitzung } from '../db/schema';
import { getEinstellung } from './einstellungen';

export const SITZUNG_TAGE = 30;
export const MIN_PASSWORT_LAENGE = 10;

export type Benutzer = { id: number; benutzername: string };

export function hatBenutzer(): boolean {
	return getDb().select({ id: benutzer.id }).from(benutzer).limit(1).get() !== undefined;
}

export async function benutzerAnlegen(benutzername: string, passwort: string): Promise<Benutzer> {
	if (hatBenutzer()) throw new Error('Es ist bereits ein Benutzer eingerichtet.');
	pruefePasswort(passwort);
	const name = benutzername.trim();
	if (name.length < 3) throw new Error('Der Benutzername muss mindestens 3 Zeichen lang sein.');
	const row = getDb()
		.insert(benutzer)
		.values({ benutzername: name, passwortHash: await hashPassword(passwort) })
		.returning({ id: benutzer.id, benutzername: benutzer.benutzername })
		.get();
	return row;
}

function pruefePasswort(passwort: string) {
	if (passwort.length < MIN_PASSWORT_LAENGE) {
		throw new Error(`Das Passwort muss mindestens ${MIN_PASSWORT_LAENGE} Zeichen lang sein.`);
	}
}

export type AnmeldeErgebnis =
	| { ok: true; token: string; laeuftAb: Date; benutzer: Benutzer }
	| { ok: false; grund: 'falsch'; verbleibend: number }
	| { ok: false; grund: 'gesperrt'; bis: Date };

/** Prüft die Anmeldung. Nach zu vielen Fehlversuchen wird für eine Zeit gesperrt. */
export async function anmelden(
	benutzername: string,
	passwort: string,
	now = new Date()
): Promise<AnmeldeErgebnis> {
	const db = getDb();
	// Es gibt genau einen Benutzer: Fehlversuche zählen auch bei falschem Benutzernamen.
	const user = db.select().from(benutzer).limit(1).get();
	if (!user) return { ok: false, grund: 'falsch', verbleibend: 0 };

	if (user.gesperrtBis && new Date(user.gesperrtBis) > now) {
		return { ok: false, grund: 'gesperrt', bis: new Date(user.gesperrtBis) };
	}

	const richtig =
		user.benutzername.toLowerCase() === benutzername.trim().toLowerCase() &&
		(await verifyPassword(passwort, user.passwortHash));

	if (!richtig) {
		const max = getEinstellung('login.maxVersuche');
		const versuche = user.fehlversuche + 1;
		if (versuche >= max) {
			const bis = new Date(now.getTime() + getEinstellung('login.sperrMinuten') * 60_000);
			db.update(benutzer)
				.set({ fehlversuche: 0, gesperrtBis: bis.toISOString() })
				.where(eq(benutzer.id, user.id))
				.run();
			return { ok: false, grund: 'gesperrt', bis };
		}
		db.update(benutzer).set({ fehlversuche: versuche }).where(eq(benutzer.id, user.id)).run();
		return { ok: false, grund: 'falsch', verbleibend: max - versuche };
	}

	db.update(benutzer)
		.set({ fehlversuche: 0, gesperrtBis: null })
		.where(eq(benutzer.id, user.id))
		.run();
	const token = randomToken();
	const laeuftAb = new Date(now.getTime() + SITZUNG_TAGE * 86_400_000);
	db.insert(sitzung)
		.values({ id: sha256(token), benutzerId: user.id, laeuftAbAm: laeuftAb.toISOString() })
		.run();
	db.delete(sitzung).where(lt(sitzung.laeuftAbAm, now.toISOString())).run();
	return { ok: true, token, laeuftAb, benutzer: { id: user.id, benutzername: user.benutzername } };
}

/** Prüft ein Sitzungstoken und verlängert die Sitzung (gleitender Ablauf). */
export function sitzungPruefen(
	token: string | undefined,
	now = new Date()
): { benutzer: Benutzer; laeuftAb: Date } | null {
	if (!token) return null;
	const db = getDb();
	const id = sha256(token);
	const row = db
		.select({
			laeuftAbAm: sitzung.laeuftAbAm,
			id: benutzer.id,
			benutzername: benutzer.benutzername
		})
		.from(sitzung)
		.innerJoin(benutzer, eq(sitzung.benutzerId, benutzer.id))
		.where(eq(sitzung.id, id))
		.get();
	if (!row) return null;
	if (new Date(row.laeuftAbAm) <= now) {
		db.delete(sitzung).where(eq(sitzung.id, id)).run();
		return null;
	}
	let laeuftAb = new Date(row.laeuftAbAm);
	// Nur einmal am Tag verlängern, um Schreibzugriffe gering zu halten
	if (laeuftAb.getTime() - now.getTime() < (SITZUNG_TAGE - 1) * 86_400_000) {
		laeuftAb = new Date(now.getTime() + SITZUNG_TAGE * 86_400_000);
		db.update(sitzung).set({ laeuftAbAm: laeuftAb.toISOString() }).where(eq(sitzung.id, id)).run();
	}
	return { benutzer: { id: row.id, benutzername: row.benutzername }, laeuftAb };
}

export function abmelden(token: string | undefined) {
	if (!token) return;
	getDb()
		.delete(sitzung)
		.where(eq(sitzung.id, sha256(token)))
		.run();
}

export async function passwortAendern(benutzerId: number, alt: string, neu: string) {
	const db = getDb();
	const user = db.select().from(benutzer).where(eq(benutzer.id, benutzerId)).get();
	if (!user || !(await verifyPassword(alt, user.passwortHash))) {
		throw new Error('Das bisherige Passwort ist falsch.');
	}
	pruefePasswort(neu);
	db.update(benutzer)
		.set({ passwortHash: await hashPassword(neu) })
		.where(eq(benutzer.id, benutzerId))
		.run();
	// Alle anderen Sitzungen beenden
	db.delete(sitzung).where(eq(sitzung.benutzerId, benutzerId)).run();
}
