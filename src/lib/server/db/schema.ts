import { sql } from 'drizzle-orm';
import {
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';

const jetzt = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

/** Einfache Schlüssel/Wert-Tabelle für Einstellungen der App (Werte als JSON). */
export const einstellung = sqliteTable('einstellung', {
	schluessel: text('schluessel').primaryKey(),
	wert: text('wert', { mode: 'json' }).notNull(),
	aktualisiertAm: text('aktualisiert_am').notNull().default(jetzt)
});

/** Der (einzige) Benutzer der App. */
export const benutzer = sqliteTable('benutzer', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	benutzername: text('benutzername').notNull().unique(),
	passwortHash: text('passwort_hash').notNull(),
	fehlversuche: integer('fehlversuche').notNull().default(0),
	gesperrtBis: text('gesperrt_bis'),
	erstelltAm: text('erstellt_am').notNull().default(jetzt)
});

/** Anmeldesitzungen. Gespeichert wird nur der SHA-256-Hash des Cookie-Tokens. */
export const sitzung = sqliteTable('sitzung', {
	id: text('id').primaryKey(),
	benutzerId: integer('benutzer_id')
		.notNull()
		.references(() => benutzer.id, { onDelete: 'cascade' }),
	laeuftAbAm: text('laeuft_ab_am').notNull(),
	erstelltAm: text('erstellt_am').notNull().default(jetzt)
});

// ---------------------------------------------------------------------------
// Stammdaten (Phase 1)
// ---------------------------------------------------------------------------

export const gewerk = sqliteTable('gewerk', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull().unique(),
	sortierung: integer('sortierung').notNull().default(0)
});

export const firma = sqliteTable(
	'firma',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		name: text('name').notNull(),
		anschrift: text('anschrift'),
		website: text('website'),
		telefon: text('telefon'),
		bewertung: integer('bewertung'),
		favorit: integer('favorit', { mode: 'boolean' }).notNull().default(false),
		erstelltAm: text('erstellt_am').notNull().default(jetzt),
		aktualisiertAm: text('aktualisiert_am').notNull().default(jetzt)
	},
	(t) => [index('firma_name_idx').on(t.name)]
);

export const firmaGewerk = sqliteTable(
	'firma_gewerk',
	{
		firmaId: integer('firma_id')
			.notNull()
			.references(() => firma.id, { onDelete: 'cascade' }),
		gewerkId: integer('gewerk_id')
			.notNull()
			.references(() => gewerk.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.firmaId, t.gewerkId] })]
);

export const firmaDomain = sqliteTable(
	'firma_domain',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		firmaId: integer('firma_id')
			.notNull()
			.references(() => firma.id, { onDelete: 'cascade' }),
		domain: text('domain').notNull()
	},
	(t) => [
		uniqueIndex('firma_domain_unique').on(t.firmaId, t.domain),
		index('firma_domain_idx').on(t.domain)
	]
);

export const kontakt = sqliteTable(
	'kontakt',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		firmaId: integer('firma_id')
			.notNull()
			.references(() => firma.id, { onDelete: 'cascade' }),
		anrede: text('anrede', { enum: ['herr', 'frau', 'keine'] })
			.notNull()
			.default('keine'),
		titel: text('titel'),
		vorname: text('vorname'),
		nachname: text('nachname'),
		rolle: text('rolle'),
		email: text('email'),
		telefon: text('telefon'),
		hauptkontakt: integer('hauptkontakt', { mode: 'boolean' }).notNull().default(false),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [index('kontakt_firma_idx').on(t.firmaId), index('kontakt_email_idx').on(t.email)]
);

export const projekt = sqliteTable('projekt', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	titel: text('titel').notNull(),
	beschreibung: text('beschreibung'),
	adresse: text('adresse'),
	antwortfrist: text('antwortfrist'),
	budgetCent: integer('budget_cent'),
	status: text('status', { enum: ['aktiv', 'abgeschlossen', 'archiviert'] })
		.notNull()
		.default('aktiv'),
	ersterVersandAm: text('erster_versand_am'),
	erstelltAm: text('erstellt_am').notNull().default(jetzt),
	aktualisiertAm: text('aktualisiert_am').notNull().default(jetzt)
});

export const projektBudget = sqliteTable(
	'projekt_budget',
	{
		projektId: integer('projekt_id')
			.notNull()
			.references(() => projekt.id, { onDelete: 'cascade' }),
		gewerkId: integer('gewerk_id')
			.notNull()
			.references(() => gewerk.id, { onDelete: 'cascade' }),
		budgetCent: integer('budget_cent').notNull()
	},
	(t) => [primaryKey({ columns: [t.projektId, t.gewerkId] })]
);

/** Anpassbare Status für Firmen im Projekt. `rolle` verknüpft Automatiken mit einem Status. */
export const status = sqliteTable('status', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	farbe: text('farbe').notNull().default('#64748b'),
	sortierung: integer('sortierung').notNull().default(0),
	abgeschlossen: integer('abgeschlossen', { mode: 'boolean' }).notNull().default(false),
	rolle: text('rolle', {
		enum: ['vorgemerkt', 'angefragt', 'antwort', 'angebot', 'abgesagt', 'abgelehnt', 'beauftragt']
	})
});

export const projektFirma = sqliteTable(
	'projekt_firma',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		projektId: integer('projekt_id')
			.notNull()
			.references(() => projekt.id, { onDelete: 'cascade' }),
		firmaId: integer('firma_id')
			.notNull()
			.references(() => firma.id, { onDelete: 'cascade' }),
		gewerkId: integer('gewerk_id').references(() => gewerk.id, { onDelete: 'set null' }),
		statusId: integer('status_id')
			.notNull()
			.references(() => status.id),
		erinnerungAm: text('erinnerung_am'),
		angefragtAm: text('angefragt_am'),
		letzteAntwortAm: text('letzte_antwort_am'),
		rueckfrageMailId: integer('rueckfrage_mail_id'),
		rueckfrageOffen: integer('rueckfrage_offen', { mode: 'boolean' }).notNull().default(false),
		unzustellbar: text('unzustellbar', { mode: 'json' }).$type<{
			grund: string;
			adresse: string | null;
			am: string;
		} | null>(),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [
		index('projekt_firma_projekt_idx').on(t.projektId),
		index('projekt_firma_firma_idx').on(t.firmaId)
	]
);

/** Notizen an Projekt, Firma (global), Firma im Projekt oder einzelner Mail. */
export const notiz = sqliteTable(
	'notiz',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		projektId: integer('projekt_id').references(() => projekt.id, { onDelete: 'cascade' }),
		firmaId: integer('firma_id').references(() => firma.id, { onDelete: 'cascade' }),
		projektFirmaId: integer('projekt_firma_id').references(() => projektFirma.id, {
			onDelete: 'cascade'
		}),
		mailId: integer('mail_id'),
		text: text('text').notNull(),
		quelle: text('quelle', { enum: ['ui', 'ki', 'system'] })
			.notNull()
			.default('ui'),
		erstelltAm: text('erstellt_am').notNull().default(jetzt),
		aktualisiertAm: text('aktualisiert_am').notNull().default(jetzt)
	},
	(t) => [
		index('notiz_projekt_idx').on(t.projektId),
		index('notiz_firma_idx').on(t.firmaId),
		index('notiz_pf_idx').on(t.projektFirmaId),
		index('notiz_mail_idx').on(t.mailId)
	]
);

export const aufgabe = sqliteTable(
	'aufgabe',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		projektId: integer('projekt_id')
			.notNull()
			.references(() => projekt.id, { onDelete: 'cascade' }),
		text: text('text').notNull(),
		faelligAm: text('faellig_am'),
		erledigt: integer('erledigt', { mode: 'boolean' }).notNull().default(false),
		erledigtAm: text('erledigt_am'),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [index('aufgabe_projekt_idx').on(t.projektId)]
);

/** Aktivitäts-Timeline (Mails, Notizen, Statusänderungen, Änderungen über KI …). */
export const aktivitaet = sqliteTable(
	'aktivitaet',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		projektId: integer('projekt_id').references(() => projekt.id, { onDelete: 'cascade' }),
		firmaId: integer('firma_id').references(() => firma.id, { onDelete: 'cascade' }),
		projektFirmaId: integer('projekt_firma_id').references(() => projektFirma.id, {
			onDelete: 'cascade'
		}),
		typ: text('typ').notNull(),
		text: text('text').notNull(),
		quelle: text('quelle', { enum: ['ui', 'ki', 'system', 'mail', 'api'] })
			.notNull()
			.default('ui'),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [
		index('aktivitaet_projekt_idx').on(t.projektId, t.erstelltAm),
		index('aktivitaet_zeit_idx').on(t.erstelltAm)
	]
);

/** Gespeicherte Dateien (Anhänge, Projektunterlagen). Der Speicherpfad ergibt sich aus der ID. */
export const datei = sqliteTable(
	'datei',
	{
		id: text('id').primaryKey(),
		name: text('name').notNull(),
		mime: text('mime').notNull(),
		groesse: integer('groesse').notNull(),
		sha256: text('sha256').notNull(),
		textinhalt: text('textinhalt'),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [index('datei_sha_idx').on(t.sha256)]
);

export const projektAnhang = sqliteTable(
	'projekt_anhang',
	{
		projektId: integer('projekt_id')
			.notNull()
			.references(() => projekt.id, { onDelete: 'cascade' }),
		dateiId: text('datei_id')
			.notNull()
			.references(() => datei.id, { onDelete: 'cascade' }),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [primaryKey({ columns: [t.projektId, t.dateiId] })]
);
