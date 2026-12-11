import { and, asc, desc, eq, exists, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { getDb } from '../db/instance';
import {
	angebot,
	firma,
	firmaDomain,
	firmaGewerk,
	gewerk,
	kontakt,
	projekt,
	projektFirma,
	status
} from '../db/schema';
import { protokolliere, type Quelle } from './aktivitaet';
import { getEinstellung } from './einstellungen';

export type Firma = typeof firma.$inferSelect;
export type Kontakt = typeof kontakt.$inferSelect;

// ---------------------------------------------------------------------------
// Hilfsfunktionen
// ---------------------------------------------------------------------------

/** "https://www.Beispiel-Dach.de/kontakt" → "beispiel-dach.de" */
export function normalisiereDomain(eingabe: string | null | undefined): string | null {
	if (!eingabe) return null;
	let s = eingabe.trim().toLowerCase();
	if (s.includes('@')) s = s.slice(s.lastIndexOf('@') + 1);
	s = s.replace(/^[a-z]+:\/\//, '').replace(/^www\./, '');
	s = s.split(/[/?#:]/)[0];
	if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/.test(s))
		return null;
	return s;
}

export function domainAusEmail(email: string | null | undefined): string | null {
	if (!email || !email.includes('@')) return null;
	return normalisiereDomain(email.split('@')[1]);
}

export function istFreieDomain(domain: string): boolean {
	const liste = getEinstellung('mail.freieDomains');
	return liste.includes(domain.toLowerCase());
}

const RECHTSFORMEN =
	/\b(gmbh|mbh|co|kg|ag|ug|haftungsbeschränkt|e\.?\s?k\.?|ohg|gbr|inh\.?|inhaber|e\.?\s?v\.?|und|&)\b/g;

/** Vereinfachter Firmenname für den Duplikatvergleich. */
export function normalisiereFirmenname(name: string): string {
	return name
		.toLowerCase()
		.replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c] ?? c)
		.replace(RECHTSFORMEN, ' ')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
		.replace(/\s+/g, ' ');
}

type AnredeKontakt = Pick<Kontakt, 'anrede' | 'titel' | 'vorname' | 'nachname'>;

/** Briefanrede, z. B. „Sehr geehrter Herr Dr. Müller“. */
export function anredeFuer(k: AnredeKontakt | null | undefined): string {
	if (!k || !k.nachname || k.anrede === 'keine') return 'Sehr geehrte Damen und Herren';
	const titel = k.titel ? `${k.titel.trim()} ` : '';
	return k.anrede === 'herr'
		? `Sehr geehrter Herr ${titel}${k.nachname.trim()}`
		: `Sehr geehrte Frau ${titel}${k.nachname.trim()}`;
}

/** Name des Ansprechpartners, z. B. „Herr Dr. Max Müller“. */
export function kontaktName(k: AnredeKontakt | null | undefined, mitAnrede = true): string {
	if (!k) return '';
	const teile = [
		mitAnrede && k.anrede === 'herr' ? 'Herr' : mitAnrede && k.anrede === 'frau' ? 'Frau' : '',
		k.titel,
		k.vorname,
		k.nachname
	]
		.map((t) => t?.trim())
		.filter(Boolean);
	return teile.join(' ');
}

// ---------------------------------------------------------------------------
// Lesen
// ---------------------------------------------------------------------------

export type FirmenFilter = {
	suche?: string | null;
	gewerkId?: number | null;
	favorit?: boolean;
	minBewertung?: number | null;
	domain?: string | null;
};

export type FirmaListenZeile = Firma & {
	gewerke: { id: number; name: string }[];
	domains: string[];
	hauptkontakt: Kontakt | null;
	projekte: number;
};

export function firmenListe(filter: FirmenFilter = {}, limit = 500): FirmaListenZeile[] {
	const db = getDb();
	const where: SQL[] = [];
	if (filter.suche?.trim()) {
		const q = `%${filter.suche.trim().toLowerCase()}%`;
		where.push(
			sql`(lower(${firma.name}) like ${q} or lower(coalesce(${firma.anschrift}, '')) like ${q}
				or exists (select 1 from ${kontakt} where ${kontakt.firmaId} = ${firma.id}
					and (lower(coalesce(${kontakt.nachname}, '') || ' ' || coalesce(${kontakt.vorname}, '')) like ${q}
					or lower(coalesce(${kontakt.vorname}, '') || ' ' || coalesce(${kontakt.nachname}, '')) like ${q}
					or lower(coalesce(${kontakt.email}, '')) like ${q}))
				or exists (select 1 from ${firmaDomain} where ${firmaDomain.firmaId} = ${firma.id} and ${firmaDomain.domain} like ${q}))`
		);
	}
	if (filter.gewerkId) {
		where.push(
			exists(
				db
					.select({ x: sql`1` })
					.from(firmaGewerk)
					.where(and(eq(firmaGewerk.firmaId, firma.id), eq(firmaGewerk.gewerkId, filter.gewerkId)))
			)
		);
	}
	if (filter.favorit) where.push(eq(firma.favorit, true));
	if (filter.minBewertung) where.push(gte(firma.bewertung, filter.minBewertung));
	if (filter.domain) {
		const d = normalisiereDomain(filter.domain);
		if (d) {
			where.push(
				exists(
					db
						.select({ x: sql`1` })
						.from(firmaDomain)
						.where(and(eq(firmaDomain.firmaId, firma.id), eq(firmaDomain.domain, d)))
				)
			);
		}
	}

	const firmen = db
		.select()
		.from(firma)
		.where(where.length ? and(...where) : undefined)
		.orderBy(desc(firma.favorit), asc(sql`lower(${firma.name})`))
		.limit(limit)
		.all();
	return mitDetails(firmen);
}

function mitDetails(firmen: Firma[]): FirmaListenZeile[] {
	if (firmen.length === 0) return [];
	const db = getDb();
	const ids = firmen.map((f) => f.id);
	const gewerke = db
		.select({ firmaId: firmaGewerk.firmaId, id: gewerk.id, name: gewerk.name })
		.from(firmaGewerk)
		.innerJoin(gewerk, eq(firmaGewerk.gewerkId, gewerk.id))
		.where(inArray(firmaGewerk.firmaId, ids))
		.orderBy(asc(gewerk.sortierung))
		.all();
	const domains = db.select().from(firmaDomain).where(inArray(firmaDomain.firmaId, ids)).all();
	const kontakte = db
		.select()
		.from(kontakt)
		.where(inArray(kontakt.firmaId, ids))
		.orderBy(desc(kontakt.hauptkontakt), asc(kontakt.id))
		.all();
	const projekte = db
		.select({
			firmaId: projektFirma.firmaId,
			n: sql<number>`count(distinct ${projektFirma.projektId})`
		})
		.from(projektFirma)
		.where(inArray(projektFirma.firmaId, ids))
		.groupBy(projektFirma.firmaId)
		.all();
	return firmen.map((f) => ({
		...f,
		gewerke: gewerke.filter((g) => g.firmaId === f.id).map(({ id, name }) => ({ id, name })),
		domains: domains.filter((d) => d.firmaId === f.id).map((d) => d.domain),
		hauptkontakt: kontakte.find((k) => k.firmaId === f.id) ?? null,
		projekte: projekte.find((p) => p.firmaId === f.id)?.n ?? 0
	}));
}

export function firmaHolen(id: number): FirmaListenZeile | null {
	const f = getDb().select().from(firma).where(eq(firma.id, id)).get();
	return f ? mitDetails([f])[0] : null;
}

export function kontakteDerFirma(firmaId: number): Kontakt[] {
	return getDb()
		.select()
		.from(kontakt)
		.where(eq(kontakt.firmaId, firmaId))
		.orderBy(desc(kontakt.hauptkontakt), asc(kontakt.nachname), asc(kontakt.id))
		.all();
}

export function hauptkontakt(firmaId: number): Kontakt | null {
	return kontakteDerFirma(firmaId)[0] ?? null;
}

/** Alle Projekte, in denen die Firma vorkommt, mit Status. */
export function projekteDerFirma(firmaId: number) {
	return getDb()
		.select({
			projektFirmaId: projektFirma.id,
			projektId: projekt.id,
			projektTitel: projekt.titel,
			projektStatus: projekt.status,
			gewerkName: gewerk.name,
			statusName: status.name,
			statusFarbe: status.farbe,
			angefragtAm: projektFirma.angefragtAm,
			bruttoCent: angebot.bruttoCent
		})
		.from(projektFirma)
		.innerJoin(projekt, eq(projektFirma.projektId, projekt.id))
		.leftJoin(angebot, and(eq(angebot.projektFirmaId, projektFirma.id), eq(angebot.aktuell, true)))
		.innerJoin(status, eq(projektFirma.statusId, status.id))
		.leftJoin(gewerk, eq(projektFirma.gewerkId, gewerk.id))
		.where(eq(projektFirma.firmaId, firmaId))
		.orderBy(desc(projekt.erstelltAm))
		.all();
}

export type Duplikat = { id: number; name: string; grund: string };

/** Sucht mögliche Duplikate über Namen, Domain und Mailadressen. */
export function moeglicheDuplikate(
	eingabe: { name?: string | null; domains?: string[]; emails?: string[] },
	ohneId?: number
): Duplikat[] {
	const db = getDb();
	const treffer = new Map<number, Duplikat>();
	const add = (id: number, name: string, grund: string) => {
		if (id !== ohneId && !treffer.has(id)) treffer.set(id, { id, name, grund });
	};

	if (eingabe.name?.trim()) {
		const ziel = normalisiereFirmenname(eingabe.name);
		if (ziel) {
			for (const f of db.select({ id: firma.id, name: firma.name }).from(firma).all()) {
				const n = normalisiereFirmenname(f.name);
				if (!n) continue;
				if (n === ziel) add(f.id, f.name, 'gleicher Name');
				else if (Math.min(n.length, ziel.length) >= 5 && (n.includes(ziel) || ziel.includes(n))) {
					add(f.id, f.name, 'ähnlicher Name');
				}
			}
		}
	}
	const domains = (eingabe.domains ?? [])
		.map(normalisiereDomain)
		.filter((d): d is string => !!d && !istFreieDomain(d));
	for (const e of eingabe.emails ?? []) {
		const d = domainAusEmail(e);
		if (d && !istFreieDomain(d)) domains.push(d);
	}
	if (domains.length) {
		const rows = db
			.select({ id: firma.id, name: firma.name, domain: firmaDomain.domain })
			.from(firmaDomain)
			.innerJoin(firma, eq(firmaDomain.firmaId, firma.id))
			.where(inArray(firmaDomain.domain, domains))
			.all();
		for (const r of rows) add(r.id, r.name, `gleiche Domain (${r.domain})`);
	}
	const emails = (eingabe.emails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean);
	if (emails.length) {
		const rows = db
			.select({ id: firma.id, name: firma.name, email: kontakt.email })
			.from(kontakt)
			.innerJoin(firma, eq(kontakt.firmaId, firma.id))
			.where(inArray(sql`lower(${kontakt.email})`, emails))
			.all();
		for (const r of rows) add(r.id, r.name, `gleiche E-Mail (${r.email})`);
	}
	return [...treffer.values()];
}

// ---------------------------------------------------------------------------
// Schreiben
// ---------------------------------------------------------------------------

export type FirmaEingabe = {
	name: string;
	anschrift?: string | null;
	website?: string | null;
	telefon?: string | null;
	bewertung?: number | null;
	favorit?: boolean;
	gewerkIds?: number[];
	domains?: string[];
};

function pruefeFirma(e: FirmaEingabe) {
	if (!e.name?.trim()) throw new Error('Der Firmenname fehlt.');
	if (e.bewertung !== undefined && e.bewertung !== null && (e.bewertung < 1 || e.bewertung > 5)) {
		throw new Error('Die Bewertung muss zwischen 1 und 5 liegen.');
	}
}

function normalisiereWebsite(w: string | null | undefined): string | null {
	if (!w?.trim()) return null;
	const s = w.trim();
	return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

function setzeDomains(firmaId: number, domains: string[]) {
	const db = getDb();
	const sauber = [...new Set(domains.map(normalisiereDomain).filter((d): d is string => !!d))];
	const freie = sauber.filter(istFreieDomain);
	if (freie.length) {
		throw new Error(
			`${freie.join(', ')} ist ein Freemail-Anbieter und kann nicht als Firmendomain verwendet werden.`
		);
	}
	db.delete(firmaDomain).where(eq(firmaDomain.firmaId, firmaId)).run();
	for (const domain of sauber) db.insert(firmaDomain).values({ firmaId, domain }).run();
}

function setzeGewerke(firmaId: number, gewerkIds: number[]) {
	const db = getDb();
	db.delete(firmaGewerk).where(eq(firmaGewerk.firmaId, firmaId)).run();
	for (const gewerkId of new Set(gewerkIds))
		db.insert(firmaGewerk).values({ firmaId, gewerkId }).run();
}

export function firmaAnlegen(e: FirmaEingabe, quelle: Quelle = 'ui'): Firma {
	pruefeFirma(e);
	const db = getDb();
	return db.transaction(() => {
		const neu = db
			.insert(firma)
			.values({
				name: e.name.trim(),
				anschrift: e.anschrift?.trim() || null,
				website: normalisiereWebsite(e.website),
				telefon: e.telefon?.trim() || null,
				bewertung: e.bewertung ?? null,
				favorit: e.favorit ?? false
			})
			.returning()
			.get();
		setzeGewerke(neu.id, e.gewerkIds ?? []);
		const domains = [...(e.domains ?? [])];
		if (domains.length === 0 && neu.website) {
			const d = normalisiereDomain(neu.website);
			if (d && !istFreieDomain(d)) domains.push(d);
		}
		setzeDomains(neu.id, domains);
		protokolliere({ typ: 'firma', text: `Firma „${neu.name}“ angelegt`, firmaId: neu.id, quelle });
		return neu;
	});
}

export function firmaAktualisieren(id: number, e: Partial<FirmaEingabe>, quelle: Quelle = 'ui') {
	const db = getDb();
	const alt = db.select().from(firma).where(eq(firma.id, id)).get();
	if (!alt) throw new Error('Firma nicht gefunden.');
	const zusammen: FirmaEingabe = { name: e.name ?? alt.name, ...e };
	pruefeFirma(zusammen);
	db.transaction(() => {
		db.update(firma)
			.set({
				name: zusammen.name.trim(),
				...(e.anschrift !== undefined && { anschrift: e.anschrift?.trim() || null }),
				...(e.website !== undefined && { website: normalisiereWebsite(e.website) }),
				...(e.telefon !== undefined && { telefon: e.telefon?.trim() || null }),
				...(e.bewertung !== undefined && { bewertung: e.bewertung }),
				...(e.favorit !== undefined && { favorit: e.favorit }),
				aktualisiertAm: new Date().toISOString()
			})
			.where(eq(firma.id, id))
			.run();
		if (e.gewerkIds) setzeGewerke(id, e.gewerkIds);
		if (e.domains) setzeDomains(id, e.domains);
		if (quelle !== 'ui') {
			protokolliere({
				typ: 'firma',
				text: `Firma „${zusammen.name}“ geändert`,
				firmaId: id,
				quelle
			});
		}
	});
}

export function firmaLoeschen(id: number) {
	getDb().delete(firma).where(eq(firma.id, id)).run();
}

export type KontaktEingabe = {
	anrede: 'herr' | 'frau' | 'keine';
	titel?: string | null;
	vorname?: string | null;
	nachname?: string | null;
	rolle?: string | null;
	email?: string | null;
	telefon?: string | null;
	hauptkontakt?: boolean;
};

/** Legt einen Kontakt an oder aktualisiert ihn. Übernimmt die Domain der Mailadresse, falls sinnvoll. */
export function kontaktSpeichern(
	firmaId: number,
	e: KontaktEingabe,
	kontaktId?: number,
	quelle: Quelle = 'ui'
): Kontakt {
	const db = getDb();
	const f = db.select().from(firma).where(eq(firma.id, firmaId)).get();
	if (!f) throw new Error('Firma nicht gefunden.');
	const email = e.email?.trim().toLowerCase() || null;
	if (!email && !e.nachname?.trim() && !e.vorname?.trim()) {
		throw new Error('Bitte mindestens Name oder E-Mail-Adresse angeben.');
	}
	return db.transaction(() => {
		const anzahl =
			db
				.select({ n: sql<number>`count(*)` })
				.from(kontakt)
				.where(eq(kontakt.firmaId, firmaId))
				.get()?.n ?? 0;
		const istHaupt = e.hauptkontakt || anzahl === 0 || (anzahl === 1 && kontaktId !== undefined);
		if (istHaupt) {
			db.update(kontakt).set({ hauptkontakt: false }).where(eq(kontakt.firmaId, firmaId)).run();
		}
		const werte = {
			anrede: e.anrede,
			titel: e.titel?.trim() || null,
			vorname: e.vorname?.trim() || null,
			nachname: e.nachname?.trim() || null,
			rolle: e.rolle?.trim() || null,
			email,
			telefon: e.telefon?.trim() || null,
			hauptkontakt: istHaupt
		};
		const k = kontaktId
			? db
					.update(kontakt)
					.set(werte)
					.where(and(eq(kontakt.id, kontaktId), eq(kontakt.firmaId, firmaId)))
					.returning()
					.get()
			: db
					.insert(kontakt)
					.values({ ...werte, firmaId })
					.returning()
					.get();
		if (!k) throw new Error('Kontakt nicht gefunden.');
		// Firmendomain aus der Mailadresse übernehmen, wenn noch keine Domain hinterlegt ist
		const d = domainAusEmail(email);
		if (d && !istFreieDomain(d)) {
			const vorhanden = db.select().from(firmaDomain).where(eq(firmaDomain.firmaId, firmaId)).all();
			if (vorhanden.length === 0) db.insert(firmaDomain).values({ firmaId, domain: d }).run();
		}
		if (!kontaktId) {
			protokolliere({
				typ: 'kontakt',
				text: `Kontakt ${kontaktName(k) || email} bei „${f.name}“ angelegt`,
				firmaId,
				quelle
			});
		} else if (quelle !== 'ui') {
			protokolliere({
				typ: 'kontakt',
				text: `Kontakt ${kontaktName(k) || email} bei „${f.name}“ geändert`,
				firmaId,
				quelle
			});
		}
		return k;
	});
}

export function kontaktLoeschen(firmaId: number, kontaktId: number) {
	const db = getDb();
	db.transaction(() => {
		const k = db
			.select()
			.from(kontakt)
			.where(and(eq(kontakt.id, kontaktId), eq(kontakt.firmaId, firmaId)))
			.get();
		if (!k) return;
		db.delete(kontakt).where(eq(kontakt.id, kontaktId)).run();
		if (k.hauptkontakt) {
			const naechster = db
				.select()
				.from(kontakt)
				.where(eq(kontakt.firmaId, firmaId))
				.orderBy(asc(kontakt.id))
				.get();
			if (naechster) {
				db.update(kontakt).set({ hauptkontakt: true }).where(eq(kontakt.id, naechster.id)).run();
			}
		}
	});
}
