import { defineConfig } from 'drizzle-kit';

// Nur für drizzle-kit (Migrationen erzeugen, Studio). Die App selbst migriert beim Start.
export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'sqlite',
	dbCredentials: { url: `${process.env.DATA_DIR ?? './data'}/angebotssucher.db` },
	verbose: true,
	strict: true
});
