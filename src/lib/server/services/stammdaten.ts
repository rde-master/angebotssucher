import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { firmaGewerk, gewerk, projektBudget, projektFirma, status } from '../db/schema';

export const STANDARD_GEWERKE = [
	'Dach',
	'Fenster',
	'Türen',
	'Elektro',
	'Sanitär',
	'Heizung',
	'Maler',
	'Fassade',
	'Zimmerer',
	'Trockenbau',
	'Fliesen',
	'Bodenbelag',
	'Estrich',
	'Maurer',
	'Gerüst',
	'Garten- und Landschaftsbau',
	'Photovoltaik',
	'Schreiner',
	'Sonstiges'
];

export const STANDARD_STATUS: {
	name: string;
	farbe: string;
	abgeschlossen: boolean;
	rolle: (typeof status.$inferInsert)['rolle'];
}[] = [
	{ name: 'Vorgemerkt', farbe: '#64748b', abgeschlossen: false, rolle: 'vorgemerkt' },
	{ name: 'Angefragt', farbe: '#2563eb', abgeschlossen: false, rolle: 'angefragt' },
	{ name: 'Antwort erhalten', farbe: '#0891b2', abgeschlossen: false, rolle: 'antwort' },
	{ name: 'Angebot liegt vor', farbe: '#7c3aed', abgeschlossen: false, rolle: 'angebot' },
	{ name: 'Abgesagt (Firma)', farbe: '#9ca3af', abgeschlossen: true, rolle: 'abgesagt' },
	{ name: 'Abgelehnt (von mir)', farbe: '#dc2626', abgeschlossen: true, rolle: 'abgelehnt' },
	{ name: 'Beauftragt', farbe: '#16a34a', abgeschlossen: true, rolle: 'beauftragt' }
];

/** Legt Standard-Gewerke und -Status an, wenn die Tabellen leer sind. */
export function standardDatenAnlegen() {
	const db = getDb();
	db.transaction((tx) => {
		const anzahlGewerke =
			tx
				.select({ n: sql<number>`count(*)` })
				.from(gewerk)
				.get()?.n ?? 0;
		if (anzahlGewerke === 0) {
			STANDARD_GEWERKE.forEach((name, i) =>
				tx.insert(gewerk).values({ name, sortierung: i }).run()
			);
		}
		const anzahlStatus =
			tx
				.select({ n: sql<number>`count(*)` })
				.from(status)
				.get()?.n ?? 0;
		if (anzahlStatus === 0) {
			STANDARD_STATUS.forEach((s, i) =>
				tx
					.insert(status)
					.values({ ...s, sortierung: i })
					.run()
			);
		}
	});
}

// ---- Gewerke ----

export type Gewerk = typeof gewerk.$inferSelect;

export function gewerkeListe(): (Gewerk & { firmen: number })[] {
	return getDb()
		.select({
			id: gewerk.id,
			name: gewerk.name,
			sortierung: gewerk.sortierung,
			firmen: sql<number>`(select count(*) from ${firmaGewerk} where ${firmaGewerk.gewerkId} = ${gewerk.id})`
		})
		.from(gewerk)
		.orderBy(asc(gewerk.sortierung), asc(gewerk.name))
		.all();
}

export function gewerkAnlegen(name: string): Gewerk {
	const n = name.trim();
	if (!n) throw new Error('Name fehlt');
	const db = getDb();
	const vorhanden = db
		.select()
		.from(gewerk)
		.where(sql`lower(${gewerk.name}) = lower(${n})`)
		.get();
	if (vorhanden) return vorhanden;
	const max = db
		.select({ m: sql<number>`coalesce(max(${gewerk.sortierung}), 0)` })
		.from(gewerk)
		.get();
	return db
		.insert(gewerk)
		.values({ name: n, sortierung: (max?.m ?? 0) + 1 })
		.returning()
		.get();
}

export function gewerkUmbenennen(id: number, name: string) {
	const n = name.trim();
	if (!n) throw new Error('Name fehlt');
	getDb().update(gewerk).set({ name: n }).where(eq(gewerk.id, id)).run();
}

export function gewerkLoeschen(id: number) {
	const db = getDb();
	db.transaction((tx) => {
		tx.update(projektFirma).set({ gewerkId: null }).where(eq(projektFirma.gewerkId, id)).run();
		tx.delete(projektBudget).where(eq(projektBudget.gewerkId, id)).run();
		tx.delete(gewerk).where(eq(gewerk.id, id)).run();
	});
}

export function gewerkVerschieben(id: number, richtung: -1 | 1) {
	verschiebe(gewerkeListe(), id, richtung, (eintragId, sortierung) =>
		getDb().update(gewerk).set({ sortierung }).where(eq(gewerk.id, eintragId)).run()
	);
}

/** Tauscht ein Element mit seinem Nachbarn und nummeriert neu durch. */
export function verschiebe<T extends { id: number }>(
	liste: T[],
	id: number,
	richtung: -1 | 1,
	speichern: (id: number, sortierung: number) => void
) {
	const ids = liste.map((e) => e.id);
	const i = ids.indexOf(id);
	const j = i + richtung;
	if (i < 0 || j < 0 || j >= ids.length) return;
	[ids[i], ids[j]] = [ids[j], ids[i]];
	getDb().transaction(() => ids.forEach((eintragId, pos) => speichern(eintragId, pos)));
}

// ---- Status ----

export type Status = typeof status.$inferSelect;
export type StatusRolle = NonNullable<Status['rolle']>;

export function statusListe(): (Status & { verwendet: number })[] {
	return getDb()
		.select({
			id: status.id,
			name: status.name,
			farbe: status.farbe,
			sortierung: status.sortierung,
			abgeschlossen: status.abgeschlossen,
			rolle: status.rolle,
			verwendet: sql<number>`(select count(*) from ${projektFirma} where ${projektFirma.statusId} = ${status.id})`
		})
		.from(status)
		.orderBy(asc(status.sortierung), asc(status.id))
		.all();
}

export function statusMitRolle(rolle: StatusRolle): Status | undefined {
	return getDb().select().from(status).where(eq(status.rolle, rolle)).get();
}

/** Status für neu hinzugefügte Firmen: Rolle „vorgemerkt“ oder der erste in der Reihenfolge. */
export function startStatus(): Status {
	const s = statusMitRolle('vorgemerkt') ?? statusListe()[0];
	if (!s) throw new Error('Es ist kein Status angelegt.');
	return s;
}

export type StatusEingabe = { name: string; farbe: string; abgeschlossen: boolean };

export function statusAnlegen(eingabe: StatusEingabe): Status {
	const db = getDb();
	const max = db
		.select({ m: sql<number>`coalesce(max(${status.sortierung}), 0)` })
		.from(status)
		.get();
	return db
		.insert(status)
		.values({ ...eingabe, sortierung: (max?.m ?? 0) + 1 })
		.returning()
		.get();
}

export function statusAktualisieren(id: number, eingabe: StatusEingabe) {
	getDb().update(status).set(eingabe).where(eq(status.id, id)).run();
}

export function statusLoeschen(id: number, ersatzId?: number) {
	const db = getDb();
	const verwendet =
		db
			.select({ n: sql<number>`count(*)` })
			.from(projektFirma)
			.where(eq(projektFirma.statusId, id))
			.get()?.n ?? 0;
	if (verwendet > 0) {
		if (!ersatzId || ersatzId === id) {
			throw new Error('Der Status wird noch verwendet. Bitte einen Ersatzstatus wählen.');
		}
		db.update(projektFirma).set({ statusId: ersatzId }).where(eq(projektFirma.statusId, id)).run();
	}
	db.delete(status).where(eq(status.id, id)).run();
}

export function statusVerschieben(id: number, richtung: -1 | 1) {
	verschiebe(statusListe(), id, richtung, (eintragId, sortierung) =>
		getDb().update(status).set({ sortierung }).where(eq(status.id, eintragId)).run()
	);
}
