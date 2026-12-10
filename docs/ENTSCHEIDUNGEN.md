# Entscheidungen

Format: Datum – Entscheidung – Begründung.

## 2026-12-10 – SvelteKit (adapter-node) statt Fastify + Vite/Svelte

Ein Framework für UI und Server, ein Prozess, ein Build. Form Actions und Server-Routen decken Weboberfläche, REST-API (`/api/v1`) und den MCP-Endpunkt (`/mcp`, Streamable HTTP über Web-Standard-Request/Response) ab. Weniger Bausteine, weniger Konfiguration.

## 2026-12-10 – SvelteKit 3 / Svelte 5 / Vite 8 (aktuelle Versionen)

Neues Projekt, daher direkt auf den aktuellen Hauptversionen. Folgen: Umgebungsvariablen über `src/env.ts` (`defineEnvVars`) mit Prüfung beim Start; Imports aus `src/lib` über `#lib/...`.

## 2026-12-10 – Node.js 26 (aktive LTS) mit `node:26-bookworm-slim`

Node 26 ist seit Oktober 2026 die aktive LTS-Version. Debian-basiertes Image (glibc) statt Alpine, damit native Module wie `better-sqlite3` ohne Sonderwege laufen; `tzdata` ist enthalten.

## 2026-12-10 – SQLite über better-sqlite3 + Drizzle, Migration beim Start mit Sicherung

better-sqlite3 ist synchron und schnell, bringt FTS5 (globale Suche) und die Online-Backup-API (Backup-Download, Sicherung vor Migration) mit. Migrationen werden mit drizzle-kit als SQL erzeugt und beim Start eingespielt. Bei einer bestehenden DB mit ausstehenden Migrationen wird vorher eine Sicherung in `DATA_DIR/sicherungen/` angelegt (die letzten 5 bleiben). WAL-Modus und `foreign_keys = ON`.

## 2026-12-10 – `APP_SECRET` wird erst beim Start erzwungen

SvelteKit wertet `src/env.ts` auch bei der Build-Analyse aus. Damit der Build ohne Geheimnis funktioniert (CI, Docker), prüft das Schema nur die Mindestlänge; das Vorhandensein erzwingt der `init`-Hook beim Start. Ohne `APP_SECRET` beendet sich die App mit einer klaren Meldung.

## 2026-12-10 – Eigener Startpunkt `server.js`

Übersetzt die im Plan festgelegte Variable `BASE_URL` in `ORIGIN` von adapter-node, setzt ohne `BASE_URL` die Forwarded-Header (Nginx Proxy Manager) und hebt das Upload-Limit von 512 KB auf 200 MB (Anhänge, Backup-Wiederherstellung).

## 2026-12-10 – semantic-release mit Startversion 0.1.0

Vollautomatisch auf `main`, keine Release-PRs. Das erste Commit wird mit `v0.0.0` getaggt, damit das erste `feat:` zu 0.1.0 führt (semantic-release beginnt sonst bei 1.0.0). Vor 1.0.0 führen Breaking Changes nur zu Minor-Releases; 1.0.0 wird nach Erfüllung der Definition of Done bewusst ausgelöst. Changelog-Abschnitte auf Deutsch. Das Docker-Image wird im selben Workflow nur gebaut und gepusht, wenn ein neuer Tag entstanden ist (Tags `x.y.z`, `x.y`, `latest`).

## 2026-12-10 – Eigenes CSS statt Tailwind

Kleine, selbst gepflegte Gestaltung über CSS-Variablen (`light-dark()`, Dark/Light/Auto). Weniger Abhängigkeiten und keine Build-Konfiguration für ein Utility-Framework.

## 2026-12-10 – GreenMail als Test-Mailserver

Ein Container mit SMTP und IMAP, Benutzer werden beim ersten Login angelegt. Ermöglicht echte Tests für Versand, IMAP-APPEND in „Gesendet“ und Abruf, ohne ein echtes Postfach zu berühren.
