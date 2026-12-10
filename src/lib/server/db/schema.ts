import { sql } from 'drizzle-orm';
import { sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Einfache Schlüssel/Wert-Tabelle für Einstellungen der App (Werte als JSON). */
export const einstellung = sqliteTable('einstellung', {
	schluessel: text('schluessel').primaryKey(),
	wert: text('wert', { mode: 'json' }).notNull(),
	aktualisiertAm: text('aktualisiert_am')
		.notNull()
		.default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
});
