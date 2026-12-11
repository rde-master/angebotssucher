# CLAUDE.md – Angebotssucher

Selbst gehostete Web-App (privat, ein Nutzer), um Angebote von Firmen per E-Mail einzuholen, Antworten automatisch zuzuordnen und Angebote zu vergleichen. **Vollständige Vorgabe: [docs/PLAN.md](docs/PLAN.md)** – bei Unklarheiten zuerst dort nachsehen.

- Fortschritt je Phase: [docs/FORTSCHRITT.md](docs/FORTSCHRITT.md) (nach jedem Arbeitspaket aktualisieren)
- Entscheidungen: [docs/ENTSCHEIDUNGEN.md](docs/ENTSCHEIDUNGEN.md) (Datum, Entscheidung, Begründung)

## Befehle

```sh
npm run dev           # Entwicklungsserver (liest .env, DATA_DIR=./data)
npm run build         # Produktions-Build nach build/
npm start             # gebaute App starten (node server.js)
npm run verify        # lint + check + test – muss vor jedem Push grün sein
npm run test:e2e      # Playwright (baut und startet die App selbst, Daten in test-data/)
npm run db:generate -- --name <name>   # Migration nach Schemaänderung erzeugen
docker compose -f docker-compose.test.yml up -d   # Test-Mailserver (GreenMail)
docker build -t angebotssucher:dev .
```

## Architektur

- **SvelteKit 3** (Svelte 5 Runes, TypeScript) mit `adapter-node`; UI und Server in einem Prozess.
- `server.js`: Container-Startpunkt, setzt Standards für adapter-node (`BASE_URL` → `ORIGIN`, Forwarded-Header, `BODY_SIZE_LIMIT`) und lädt `build/index.js`.
- `src/env.ts`: alle Umgebungsvariablen (`APP_SECRET`, `TZ`, `PORT`, `DATA_DIR`, `BASE_URL`, `LOG_LEVEL`), Prüfung in `src/lib/env-parsers.ts`. Zugriff serverseitig über `$app/env/private`.
- `src/hooks.server.ts`: `init` prüft `APP_SECRET` und initialisiert die DB (nicht beim Build).
- **Datenbank:** SQLite (better-sqlite3) + Drizzle ORM. Schema in `src/lib/server/db/schema.ts`, Migrationen in `drizzle/` (mit drizzle-kit erzeugt, beim Start eingespielt). Vor jeder Migration einer bestehenden DB wird automatisch eine Sicherung in `DATA_DIR/sicherungen/` angelegt (letzte 5 bleiben).
- **Service-Schicht** unter `src/lib/server/services/`, gemeinsam genutzt von UI, REST-API und MCP.
- **REST-API & MCP** unter `src/lib/server/api/`: `lesen.ts`/`schreiben.ts` (erlaubter Umfang, zod-Schemas), `rest.ts` (Routentabelle → Catch-all `src/routes/api/v1/[...pfad]` und OpenAPI), `mcp.ts` (Tools, zustandslos, Route `src/routes/mcp`). Neue Endpunkte/Tools nur dort ergänzen; Mails senden, Status/Angebote ändern und Löschen bleiben gesperrt. Mail-Logik (Versand, Empfang, Erkennung) unter `src/lib/server/mail/`.
- **Hintergrundjobs** (`src/lib/server/jobs/alle.ts`) im selben Prozess: IMAP-Abruf, Versand-Warteschlange, PDF-Textextraktion, tägliche Pushover-Zusammenfassung, Protokoll aufräumen.
- **Volltextsuche:** FTS5-Tabelle `suche`, gepflegt per SQL-Trigger (Migration `0006_suche`). Neue durchsuchbare Felder → neue Migration mit angepassten Triggern.
- **Pushover in Tests** nie echt aufrufen: `fetch` mit `vi.stubGlobal` mocken.

## Konventionen

- **Direkt auf `main`**, kleine Commits nach Conventional Commits: Präfix englisch (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, `ci:`, `build:`), Beschreibung **deutsch**. `feat`/`fix` lösen ein Release aus.
- Vor 1.0.0 löst `BREAKING CHANGE` nur ein Minor-Release aus (Regel in `.releaserc.json`, ab 1.0.0 entfernen). 1.0.0 wird bewusst gesetzt, wenn die Definition of Done erfüllt ist.
- Imports aus `src/lib` über Subpath-Imports mit Endung: `#lib/server/db/index.js` (SvelteKit 3, `$lib` gibt es nicht mehr).
- UI-Texte, Fehlermeldungen, Code-Kommentare und Bezeichner der Fachlichkeit auf Deutsch (z. B. Tabellen `firma`, `projekt`); technische Begriffe dürfen englisch bleiben.
- DB-Migrationen müssen rückwärtsverträglich sein (Dockhand spielt `latest` automatisch ein): nur additive Änderungen, keine Spalten löschen/umbenennen ohne Übergangsphase.
- Tests: Unit-/Integrationstests als `*.spec.ts` neben dem Code (Vitest), E2E unter `tests/e2e/*.e2e.ts` (Playwright).

## Regeln

- **Keine Geheimnisse committen** (`.env` ist ignoriert, nur `.env.example` pflegen).
- **Keine echten Mails an Firmen** – Mail-Tests nur gegen den Test-Mailserver aus `docker-compose.test.yml`.
- HTML-Mails immer bereinigen; Uploads auf Typ und Größe prüfen; Dateipfade nie aus Nutzereingaben bauen; Tokens nur gehasht speichern; Passwörter/Tokens nie loggen.
- Rote CI sofort beheben. Nach jedem Release prüfen, ob das Image in GHCR liegt und mit `docker-compose.yml` startet.
