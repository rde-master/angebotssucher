import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '../db/instance';
import {
	datei,
	firma,
	gewerk,
	kontakt,
	projekt,
	projektAnhang,
	projektBudget,
	projektFirma,
	status
} from '../db/schema';
import { protokolliere, type Quelle } from './aktivitaet';
import { startStatus, statusMitRolle, type StatusRolle } from './stammdaten';

export type Projekt = typeof projekt.$inferSelect;
export type ProjektStatus = Projekt['status'];

export const PROJEKT_STATUS: { wert: ProjektStatus; label: string }[] = [
	{ wert: 'aktiv', label: 'Aktiv' },
	{ wert: 'abgeschlossen', label: 'Abgeschlossen' },
	{ wert: 'archiviert', label: 'Archiviert' }
];

export type ProjektEingabe = {
	titel: string;
	beschreibung?: string | null;
	adresse?: string | null;
	antwortfrist?: string | null;
	budgetCent?: number | null;
};

// ---------------------------------------------------------------------------
// Projekte
// ---------------------------------------------------------------------------

export type ProjektListenZeile = Projekt & {
	firmen: number;
	angefragt: number;
	geantwortet: number;
	abgeschlossen: number;
};

export function projekteListe(
	filter: { status?: ProjektStatus | 'alle' } = {}
): ProjektListenZeile[] {
	const db = getDb();
	const where =
		filter.status && filter.status !== 'alle' ? eq(projekt.status, filter.status) : undefined;
	const projekte = db
		.select()
		.from(projekt)
		.where(where)
		.orderBy(
			sql`case ${projekt.status} when 'aktiv' then 0 when 'abgeschlossen' then 1 else 2 end`,
			desc(projekt.erstelltAm)
		)
		.all();
	if (projekte.length === 0) return [];
	const zahlen = db
		.select({
			projektId: projektFirma.projektId,
			firmen: sql<number>`count(*)`,
			angefragt: sql<number>`sum(case when ${projektFirma.angefragtAm} is not null then 1 else 0 end)`,
			geantwortet: sql<number>`sum(case when ${projektFirma.letzteAntwortAm} is not null then 1 else 0 end)`,
			abgeschlossen: sql<number>`sum(case when ${status.abgeschlossen} then 1 else 0 end)`
		})
		.from(projektFirma)
		.innerJoin(status, eq(projektFirma.statusId, status.id))
		.where(
			inArray(
				projektFirma.projektId,
				projekte.map((p) => p.id)
			)
		)
		.groupBy(projektFirma.projektId)
		.all();
	return projekte.map((p) => {
		const z = zahlen.find((x) => x.projektId === p.id);
		return {
			...p,
			firmen: z?.firmen ?? 0,
			angefragt: z?.angefragt ?? 0,
			geantwortet: z?.geantwortet ?? 0,
			abgeschlossen: z?.abgeschlossen ?? 0
		};
	});
}

export function projektHolen(id: number): Projekt | null {
	return getDb().select().from(projekt).where(eq(projekt.id, id)).get() ?? null;
}

function pruefeProjekt(e: ProjektEingabe) {
	if (!e.titel?.trim()) throw new Error('Der Projekttitel fehlt.');
	if (e.antwortfrist && !/^\d{4}-\d{2}-\d{2}$/.test(e.antwortfrist)) {
		throw new Error('Ungültige Antwortfrist.');
	}
	if (e.budgetCent !== undefined && e.budgetCent !== null && e.budgetCent < 0) {
		throw new Error('Das Budget darf nicht negativ sein.');
	}
}

export function projektAnlegen(e: ProjektEingabe, quelle: Quelle = 'ui'): Projekt {
	pruefeProjekt(e);
	const p = getDb()
		.insert(projekt)
		.values({
			titel: e.titel.trim(),
			beschreibung: e.beschreibung?.trim() || null,
			adresse: e.adresse?.trim() || null,
			antwortfrist: e.antwortfrist || null,
			budgetCent: e.budgetCent ?? null
		})
		.returning()
		.get();
	protokolliere({ typ: 'projekt', text: `Projekt „${p.titel}“ angelegt`, projektId: p.id, quelle });
	return p;
}

export function projektAktualisieren(id: number, e: ProjektEingabe) {
	pruefeProjekt(e);
	getDb()
		.update(projekt)
		.set({
			titel: e.titel.trim(),
			beschreibung: e.beschreibung?.trim() || null,
			adresse: e.adresse?.trim() || null,
			antwortfrist: e.antwortfrist || null,
			budgetCent: e.budgetCent ?? null,
			aktualisiertAm: new Date().toISOString()
		})
		.where(eq(projekt.id, id))
		.run();
}

export function projektStatusSetzen(id: number, neu: ProjektStatus, quelle: Quelle = 'ui') {
	const p = projektHolen(id);
	if (!p || p.status === neu) return;
	getDb()
		.update(projekt)
		.set({ status: neu, aktualisiertAm: new Date().toISOString() })
		.where(eq(projekt.id, id))
		.run();
	const label = PROJEKT_STATUS.find((s) => s.wert === neu)?.label ?? neu;
	protokolliere({ typ: 'projekt', text: `Projekt auf „${label}“ gesetzt`, projektId: id, quelle });
}

export function projektLoeschen(id: number) {
	getDb().delete(projekt).where(eq(projekt.id, id)).run();
}

export function projektBudgets(projektId: number) {
	return getDb()
		.select({
			gewerkId: projektBudget.gewerkId,
			name: gewerk.name,
			budgetCent: projektBudget.budgetCent
		})
		.from(projektBudget)
		.innerJoin(gewerk, eq(projektBudget.gewerkId, gewerk.id))
		.where(eq(projektBudget.projektId, projektId))
		.orderBy(asc(gewerk.sortierung))
		.all();
}

export function projektBudgetsSetzen(
	projektId: number,
	budgets: { gewerkId: number; budgetCent: number | null }[]
) {
	const db = getDb();
	db.transaction(() => {
		db.delete(projektBudget).where(eq(projektBudget.projektId, projektId)).run();
		for (const b of budgets) {
			if (b.budgetCent !== null && b.budgetCent >= 0) {
				db.insert(projektBudget)
					.values({ projektId, gewerkId: b.gewerkId, budgetCent: b.budgetCent })
					.run();
			}
		}
	});
}

// ---------------------------------------------------------------------------
// Firmen im Projekt
// ---------------------------------------------------------------------------

export type ProjektFirmaZeile = {
	id: number;
	projektId: number;
	firmaId: number;
	firmaName: string;
	firmaBewertung: number | null;
	firmaFavorit: boolean;
	gewerkId: number | null;
	gewerkName: string | null;
	statusId: number;
	statusName: string;
	statusFarbe: string;
	statusSortierung: number;
	statusAbgeschlossen: boolean;
	statusRolle: StatusRolle | null;
	erinnerungAm: string | null;
	angefragtAm: string | null;
	letzteAntwortAm: string | null;
	rueckfrageOffen: boolean;
	rueckfrageMailId: number | null;
	unzustellbar: { grund: string; adresse: string | null; am: string } | null;
	hauptkontaktEmail: string | null;
	projektTitel: string;
};

function projektFirmaAbfrage() {
	return getDb()
		.select({
			id: projektFirma.id,
			projektId: projektFirma.projektId,
			firmaId: projektFirma.firmaId,
			firmaName: firma.name,
			firmaBewertung: firma.bewertung,
			firmaFavorit: firma.favorit,
			gewerkId: projektFirma.gewerkId,
			gewerkName: gewerk.name,
			statusId: projektFirma.statusId,
			statusName: status.name,
			statusFarbe: status.farbe,
			statusSortierung: status.sortierung,
			statusAbgeschlossen: status.abgeschlossen,
			statusRolle: status.rolle,
			erinnerungAm: projektFirma.erinnerungAm,
			angefragtAm: projektFirma.angefragtAm,
			letzteAntwortAm: projektFirma.letzteAntwortAm,
			rueckfrageOffen: projektFirma.rueckfrageOffen,
			rueckfrageMailId: projektFirma.rueckfrageMailId,
			unzustellbar: projektFirma.unzustellbar,
			projektTitel: projekt.titel,
			hauptkontaktEmail: sql<string | null>`(select ${kontakt.email} from ${kontakt}
				where ${kontakt.firmaId} = ${projektFirma.firmaId}
				order by ${kontakt.hauptkontakt} desc, ${kontakt.id} limit 1)`
		})
		.from(projektFirma)
		.innerJoin(firma, eq(projektFirma.firmaId, firma.id))
		.innerJoin(status, eq(projektFirma.statusId, status.id))
		.innerJoin(projekt, eq(projektFirma.projektId, projekt.id))
		.leftJoin(gewerk, eq(projektFirma.gewerkId, gewerk.id))
		.$dynamic();
}

export function projektFirmen(projektId: number): ProjektFirmaZeile[] {
	return projektFirmaAbfrage()
		.where(eq(projektFirma.projektId, projektId))
		.orderBy(asc(status.sortierung), asc(sql`lower(${firma.name})`))
		.all();
}

/** Firmen in allen aktiven Projekten (für Startseite, Hinweise, Kalender). */
export function aktiveProjektFirmen(): ProjektFirmaZeile[] {
	return projektFirmaAbfrage()
		.where(eq(projekt.status, 'aktiv'))
		.orderBy(asc(projekt.titel), asc(sql`lower(${firma.name})`))
		.all();
}

export function projektFirmaHolen(id: number): ProjektFirmaZeile | null {
	return projektFirmaAbfrage().where(eq(projektFirma.id, id)).get() ?? null;
}

export function firmaHinzufuegen(
	projektId: number,
	firmaId: number,
	gewerkId: number | null,
	quelle: Quelle = 'ui'
): number {
	const db = getDb();
	const f = db.select().from(firma).where(eq(firma.id, firmaId)).get();
	if (!f) throw new Error('Firma nicht gefunden.');
	if (!projektHolen(projektId)) throw new Error('Projekt nicht gefunden.');
	const vorhanden = db
		.select({ id: projektFirma.id })
		.from(projektFirma)
		.where(
			and(
				eq(projektFirma.projektId, projektId),
				eq(projektFirma.firmaId, firmaId),
				gewerkId === null ? isNull(projektFirma.gewerkId) : eq(projektFirma.gewerkId, gewerkId)
			)
		)
		.get();
	if (vorhanden) return vorhanden.id;
	const pf = db
		.insert(projektFirma)
		.values({ projektId, firmaId, gewerkId, statusId: startStatus().id })
		.returning()
		.get();
	const g = gewerkId ? db.select().from(gewerk).where(eq(gewerk.id, gewerkId)).get() : undefined;
	protokolliere({
		typ: 'projekt-firma',
		text: `${f.name} hinzugefügt${g ? ` (${g.name})` : ''}`,
		projektId,
		firmaId,
		projektFirmaId: pf.id,
		quelle
	});
	return pf.id;
}

export function firmaEntfernen(projektFirmaId: number, quelle: Quelle = 'ui') {
	const pf = projektFirmaHolen(projektFirmaId);
	if (!pf) return;
	getDb().delete(projektFirma).where(eq(projektFirma.id, projektFirmaId)).run();
	protokolliere({
		typ: 'projekt-firma',
		text: `${pf.firmaName} aus dem Projekt entfernt`,
		projektId: pf.projektId,
		firmaId: pf.firmaId,
		quelle
	});
}

export function projektFirmaGewerkSetzen(projektFirmaId: number, gewerkId: number | null) {
	getDb().update(projektFirma).set({ gewerkId }).where(eq(projektFirma.id, projektFirmaId)).run();
}

export function statusSetzen(projektFirmaId: number, statusId: number, quelle: Quelle = 'ui') {
	const db = getDb();
	const pf = projektFirmaHolen(projektFirmaId);
	if (!pf || pf.statusId === statusId) return;
	const neu = db.select().from(status).where(eq(status.id, statusId)).get();
	if (!neu) throw new Error('Status nicht gefunden.');
	db.update(projektFirma).set({ statusId }).where(eq(projektFirma.id, projektFirmaId)).run();
	protokolliere({
		typ: 'status',
		text: `${pf.firmaName}: ${pf.statusName} → ${neu.name}`,
		projektId: pf.projektId,
		firmaId: pf.firmaId,
		projektFirmaId,
		quelle
	});
}

/**
 * Automatischer Statuswechsel (z. B. nach Versand oder erster Antwort).
 * Greift nur, wenn der aktuelle Status in der Reihenfolge noch davor steht.
 */
export function statusAutomatik(projektFirmaId: number, rolle: StatusRolle): boolean {
	const pf = projektFirmaHolen(projektFirmaId);
	const ziel = statusMitRolle(rolle);
	if (!pf || !ziel) return false;
	if (pf.statusSortierung >= ziel.sortierung || pf.statusAbgeschlossen) return false;
	statusSetzen(projektFirmaId, ziel.id, 'system');
	return true;
}

export function erinnerungSetzen(projektFirmaId: number, datum: string | null) {
	getDb()
		.update(projektFirma)
		.set({ erinnerungAm: datum })
		.where(eq(projektFirma.id, projektFirmaId))
		.run();
}

export function rueckfrageSetzen(
	projektFirmaId: number,
	offen: boolean,
	mailId: number | null = null
) {
	const pf = projektFirmaHolen(projektFirmaId);
	if (!pf) return;
	getDb()
		.update(projektFirma)
		.set({ rueckfrageOffen: offen, rueckfrageMailId: offen ? mailId : null })
		.where(eq(projektFirma.id, projektFirmaId))
		.run();
	if (pf.rueckfrageOffen !== offen) {
		protokolliere({
			typ: 'rueckfrage',
			text: offen ? `${pf.firmaName}: Rückfrage offen` : `${pf.firmaName}: Rückfrage erledigt`,
			projektId: pf.projektId,
			firmaId: pf.firmaId,
			projektFirmaId,
			quelle: 'ui'
		});
	}
}

/** Entfernt die Markierung „Unzustellbar“ (z. B. nach Korrektur der Adresse). */
export function unzustellbarAufheben(projektFirmaId: number) {
	getDb()
		.update(projektFirma)
		.set({ unzustellbar: null })
		.where(eq(projektFirma.id, projektFirmaId))
		.run();
}

// ---------------------------------------------------------------------------
// Projekt-Anhänge (Pläne, Fotos …)
// ---------------------------------------------------------------------------

export function projektAnhaenge(projektId: number) {
	return getDb()
		.select({
			id: datei.id,
			name: datei.name,
			mime: datei.mime,
			groesse: datei.groesse,
			erstelltAm: projektAnhang.erstelltAm
		})
		.from(projektAnhang)
		.innerJoin(datei, eq(projektAnhang.dateiId, datei.id))
		.where(eq(projektAnhang.projektId, projektId))
		.orderBy(asc(datei.name))
		.all();
}

export function projektAnhangHinzufuegen(projektId: number, dateiId: string) {
	getDb().insert(projektAnhang).values({ projektId, dateiId }).onConflictDoNothing().run();
}

export function projektAnhangEntfernen(projektId: number, dateiId: string) {
	getDb()
		.delete(projektAnhang)
		.where(and(eq(projektAnhang.projektId, projektId), eq(projektAnhang.dateiId, dateiId)))
		.run();
}
