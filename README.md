# Angebotssucher

Selbst gehostete Web-App für den privaten Gebrauch, um bei mehreren Firmen (z. B. Handwerkern für ein Bauvorhaben) Angebote per E-Mail einzuholen und den Überblick zu behalten: Firmen und Projekte verwalten, Anfragen aus Vorlagen verschicken, Antworten automatisch zuordnen, Angebote vergleichen.

> **Status:** im Aufbau (Phase 0, Grundgerüst). Den Fortschritt zeigt [docs/FORTSCHRITT.md](docs/FORTSCHRITT.md), die vollständige Planung [docs/PLAN.md](docs/PLAN.md).

## Installation (Docker)

Das Image liegt öffentlich in der GitHub Container Registry: `ghcr.io/rde-master/angebotssucher` (Tags `latest`, `x.y.z`, `x.y`).

1. Geheimen Schlüssel erzeugen: `openssl rand -hex 32`
2. [`docker-compose.yml`](docker-compose.yml) übernehmen (z. B. als Git-Stack in Dockhand) und daneben eine `.env` anlegen:

   ```env
   APP_SECRET=<der erzeugte Schlüssel>
   BASE_URL=https://angebote.example.lan
   ```

3. Starten: `docker compose up -d`. Die App läuft auf Port 3000.

> **Wichtig:** `APP_SECRET` nach dem ersten Start nicht mehr ändern. Damit werden gespeicherte Zugangsdaten (IMAP/SMTP, Pushover) verschlüsselt.

## Konfiguration

| Variable     | Pflicht | Standard        | Bedeutung                                                         |
| ------------ | ------- | --------------- | ----------------------------------------------------------------- |
| `APP_SECRET` | ja      | –               | Zufälliger Schlüssel, mindestens 32 Zeichen                       |
| `TZ`         | nein    | `Europe/Berlin` | Zeitzone                                                          |
| `PORT`       | nein    | `3000`          | Port des HTTP-Servers                                             |
| `DATA_DIR`   | nein    | `/data`         | Datenverzeichnis (Datenbank, Mails, Anhänge, Sicherungen)         |
| `BASE_URL`   | nein    | –               | Öffentliche Adresse hinter dem Reverse Proxy (für Links und CSRF) |
| `LOG_LEVEL`  | nein    | `info`          | `fatal`, `error`, `warn`, `info`, `debug`, `trace`                |

Alles andere (Postfach, Benachrichtigungen, Vorlagen …) wird in der App eingestellt.

## Reverse Proxy (Nginx Proxy Manager)

- Proxy Host auf `http://<docker-host>:3000` anlegen, SSL-Zertifikat aktivieren, „Websockets Support“ einschalten.
- `BASE_URL` auf die HTTPS-Adresse setzen. Ohne `BASE_URL` übernimmt die App Protokoll und Host aus den Headern `X-Forwarded-Proto` und `X-Forwarded-Host`.
- Der Healthcheck liegt unter `/health` (ohne Anmeldung).

## Daten und Backup

Alle Daten liegen im Volume `/data`:

| Pfad                      | Inhalt                                                        |
| ------------------------- | ------------------------------------------------------------- |
| `/data/angebotssucher.db` | SQLite-Datenbank (WAL-Modus, dazu `-wal`/`-shm`-Dateien)      |
| `/data/sicherungen/`      | automatische Sicherungen vor Datenbank-Migrationen (letzte 5) |

Die Sicherung des gesamten Volumes (z. B. per Proxmox) reicht aus. Ein Backup-Download in der App folgt.

## Entwicklung

Voraussetzungen: Node.js 26 (LTS), npm, Docker.

```sh
npm install
cp .env.example .env          # APP_SECRET eintragen, DATA_DIR=./data
npm run dev                   # Entwicklungsserver auf http://localhost:5173
```

| Befehl                | Zweck                                     |
| --------------------- | ----------------------------------------- |
| `npm run dev`         | Entwicklungsserver                        |
| `npm run build`       | Produktions-Build nach `build/`           |
| `npm start`           | gebaute App starten (`node server.js`)    |
| `npm run lint`        | Prettier + ESLint                         |
| `npm run check`       | Typprüfung (svelte-check)                 |
| `npm test`            | Unit-/Integrationstests (Vitest)          |
| `npm run test:e2e`    | End-to-End-Tests (Playwright)             |
| `npm run verify`      | Lint, Typprüfung und Tests in einem       |
| `npm run db:generate` | Migration aus dem Drizzle-Schema erzeugen |

Test-Mailserver (GreenMail, SMTP `3025`, IMAP `3143`): `docker compose -f docker-compose.test.yml up -d`

Commits folgen [Conventional Commits](https://www.conventionalcommits.org/) (Präfix englisch, Text deutsch). Releases, `CHANGELOG.md` und Docker-Images entstehen automatisch per semantic-release auf `main`.

## Lizenz

[MIT](LICENSE) © rde-Master
