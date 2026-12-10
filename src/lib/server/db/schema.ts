import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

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
