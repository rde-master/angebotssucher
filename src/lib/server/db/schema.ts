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

// ---------------------------------------------------------------------------
// Vorlagen, Mails, Versand (Phase 2/3)
// ---------------------------------------------------------------------------

export const VORLAGEN_TYPEN = ['anfrage', 'nachfassen', 'absage', 'auftrag', 'sonstiges'] as const;

export const vorlage = sqliteTable('vorlage', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	typ: text('typ', { enum: VORLAGEN_TYPEN }).notNull().default('anfrage'),
	betreff: text('betreff').notNull().default(''),
	html: text('html').notNull().default(''),
	signatur: integer('signatur', { mode: 'boolean' }).notNull().default(true),
	erstelltAm: text('erstellt_am').notNull().default(jetzt),
	aktualisiertAm: text('aktualisiert_am').notNull().default(jetzt)
});

export const vorlageAnhang = sqliteTable(
	'vorlage_anhang',
	{
		vorlageId: integer('vorlage_id')
			.notNull()
			.references(() => vorlage.id, { onDelete: 'cascade' }),
		dateiId: text('datei_id')
			.notNull()
			.references(() => datei.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.vorlageId, t.dateiId] })]
);

export const textbaustein = sqliteTable('textbaustein', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	name: text('name').notNull(),
	kuerzel: text('kuerzel'),
	html: text('html').notNull(),
	sortierung: integer('sortierung').notNull().default(0)
});

/** Mails (gesendet und empfangen). Ausgehende Mails dienen zugleich als Versand-Warteschlange. */
export const mail = sqliteTable(
	'mail',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		richtung: text('richtung', { enum: ['aus', 'ein'] }).notNull(),
		projektId: integer('projekt_id').references(() => projekt.id, { onDelete: 'cascade' }),
		projektFirmaId: integer('projekt_firma_id').references(() => projektFirma.id, {
			onDelete: 'set null'
		}),
		firmaId: integer('firma_id').references(() => firma.id, { onDelete: 'set null' }),
		messageId: text('message_id').notNull(),
		inReplyTo: text('in_reply_to'),
		referenzen: text('referenzen'),
		von: text('von').notNull().default(''),
		vonName: text('von_name'),
		an: text('an', { mode: 'json' }).$type<string[]>().notNull().default([]),
		cc: text('cc', { mode: 'json' }).$type<string[]>().notNull().default([]),
		betreff: text('betreff').notNull().default(''),
		text: text('text'),
		html: text('html'),
		datum: text('datum').notNull().default(jetzt),
		art: text('art', {
			enum: ['anfrage', 'nachfassen', 'absage', 'auftrag', 'sonstiges', 'antwort']
		}),
		// Ausgang
		versandStatus: text('versand_status', {
			enum: ['warteschlange', 'sendet', 'gesendet', 'fehler']
		}),
		versandGruppe: text('versand_gruppe'),
		versuche: integer('versuche').notNull().default(0),
		naechsterVersuchAm: text('naechster_versuch_am'),
		fehler: text('fehler'),
		// Eingang
		zuordnung: text('zuordnung', { enum: ['automatisch', 'manuell', 'offen', 'ignoriert'] }),
		automatisch: integer('automatisch', { mode: 'boolean' }).notNull().default(false),
		rueckkehrAm: text('rueckkehr_am'),
		unzustellbar: integer('unzustellbar', { mode: 'boolean' }).notNull().default(false),
		imapOrdner: text('imap_ordner'),
		imapUid: integer('imap_uid'),
		rohDateiId: text('roh_datei_id'),
		gelesen: integer('gelesen', { mode: 'boolean' }).notNull().default(true),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [
		uniqueIndex('mail_message_id_idx').on(t.messageId, t.richtung),
		index('mail_pf_idx').on(t.projektFirmaId, t.datum),
		index('mail_projekt_idx').on(t.projektId, t.datum),
		index('mail_versand_idx').on(t.versandStatus, t.naechsterVersuchAm),
		index('mail_zuordnung_idx').on(t.zuordnung)
	]
);

export const mailAnhang = sqliteTable(
	'mail_anhang',
	{
		mailId: integer('mail_id')
			.notNull()
			.references(() => mail.id, { onDelete: 'cascade' }),
		dateiId: text('datei_id')
			.notNull()
			.references(() => datei.id, { onDelete: 'cascade' }),
		inline: integer('inline', { mode: 'boolean' }).notNull().default(false),
		contentId: text('content_id')
	},
	(t) => [primaryKey({ columns: [t.mailId, t.dateiId] })]
);

/** Angefangene Mails (Anfragen und Antworten). */
export const entwurf = sqliteTable('entwurf', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	art: text('art', { enum: ['versand', 'antwort'] }).notNull(),
	projektId: integer('projekt_id').references(() => projekt.id, { onDelete: 'cascade' }),
	projektFirmaIds: text('projekt_firma_ids', { mode: 'json' })
		.$type<number[]>()
		.notNull()
		.default([]),
	antwortAufMailId: integer('antwort_auf_mail_id').references(() => mail.id, {
		onDelete: 'cascade'
	}),
	vorlageId: integer('vorlage_id').references(() => vorlage.id, { onDelete: 'set null' }),
	betreff: text('betreff').notNull().default(''),
	html: text('html').notNull().default(''),
	anhangIds: text('anhang_ids', { mode: 'json' }).$type<string[]>().notNull().default([]),
	empfaenger: text('empfaenger', { mode: 'json' })
		.$type<Record<string, string[]>>()
		.notNull()
		.default({}),
	erstelltAm: text('erstellt_am').notNull().default(jetzt),
	aktualisiertAm: text('aktualisiert_am').notNull().default(jetzt)
});

export const fehlerprotokoll = sqliteTable(
	'fehlerprotokoll',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		zeit: text('zeit').notNull().default(jetzt),
		stufe: text('stufe', { enum: ['fehler', 'warnung'] })
			.notNull()
			.default('fehler'),
		bereich: text('bereich').notNull(),
		meldung: text('meldung').notNull(),
		details: text('details')
	},
	(t) => [index('fehlerprotokoll_zeit_idx').on(t.zeit)]
);

/** Angebote je Firma im Projekt (mehrere möglich, genau eines ist „aktuell“). */
export const angebot = sqliteTable(
	'angebot',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		projektFirmaId: integer('projekt_firma_id')
			.notNull()
			.references(() => projektFirma.id, { onDelete: 'cascade' }),
		bezeichnung: text('bezeichnung').notNull().default(''),
		bruttoCent: integer('brutto_cent').notNull(),
		nettoCent: integer('netto_cent'),
		mwstCent: integer('mwst_cent'),
		gueltigBis: text('gueltig_bis'),
		datum: text('datum'),
		aktuell: integer('aktuell', { mode: 'boolean' }).notNull().default(false),
		/** Weitere Kriterien (Schlüssel → Wert), siehe Einstellungen */
		kriterien: text('kriterien', { mode: 'json' })
			.$type<Record<string, string | number | null>>()
			.notNull()
			.default({}),
		mailId: integer('mail_id').references(() => mail.id, { onDelete: 'set null' }),
		erstelltAm: text('erstellt_am').notNull().default(jetzt),
		aktualisiertAm: text('aktualisiert_am').notNull().default(jetzt)
	},
	(t) => [index('angebot_pf_idx').on(t.projektFirmaId)]
);

export const angebotDatei = sqliteTable(
	'angebot_datei',
	{
		angebotId: integer('angebot_id')
			.notNull()
			.references(() => angebot.id, { onDelete: 'cascade' }),
		dateiId: text('datei_id')
			.notNull()
			.references(() => datei.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.angebotId, t.dateiId] })]
);

/** Termine je Firma im Projekt (Besichtigung, Telefonat …); Zeit als lokale Zeit `YYYY-MM-DDTHH:mm`. */
export const termin = sqliteTable(
	'termin',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		projektFirmaId: integer('projekt_firma_id')
			.notNull()
			.references(() => projektFirma.id, { onDelete: 'cascade' }),
		art: text('art', { enum: ['besichtigung', 'telefonat', 'vor_ort', 'sonstiges'] })
			.notNull()
			.default('sonstiges'),
		beginn: text('beginn').notNull(),
		dauerMinuten: integer('dauer_minuten'),
		ort: text('ort'),
		notiz: text('notiz'),
		erstelltAm: text('erstellt_am').notNull().default(jetzt)
	},
	(t) => [index('termin_pf_idx').on(t.projektFirmaId), index('termin_beginn_idx').on(t.beginn)]
);

// ---------------------------------------------------------------------------
// API & MCP (Phase 5)
// ---------------------------------------------------------------------------

/** Zugangs-Tokens für REST-API, MCP und Widget. Gespeichert wird nur der SHA-256. */
export const apiToken = sqliteTable(
	'api_token',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		name: text('name').notNull(),
		typ: text('typ', { enum: ['api', 'mcp', 'widget'] }).notNull(),
		hash: text('hash').notNull(),
		/** Die letzten 4 Zeichen, nur zum Wiedererkennen */
		hinweis: text('hinweis').notNull(),
		erstelltAm: text('erstellt_am').notNull().default(jetzt),
		zuletztGenutztAm: text('zuletzt_genutzt_am'),
		widerrufenAm: text('widerrufen_am')
	},
	(t) => [uniqueIndex('api_token_hash_idx').on(t.hash)]
);
