# Fortschritt

Aktuelle Phase: **0 – Grundgerüst** (in Arbeit)

## Phase 0 – Grundgerüst

### Erledigt

- [x] Repo `rde-master/angebotssucher` (öffentlich, MIT), README, CLAUDE.md, Plan als `docs/PLAN.md`
- [x] Projektstruktur: SvelteKit 3 + TypeScript, adapter-node, ESLint/Prettier, Vitest, Playwright
- [x] Konfiguration über Umgebungsvariablen mit Prüfung (`APP_SECRET`, `TZ`, `PORT`, `DATA_DIR`, `BASE_URL`, `LOG_LEVEL`)
- [x] SQLite + Drizzle, Migrationen beim Start, automatische Sicherung vor Migrationen (letzte 5)
- [x] Healthcheck `/health`
- [x] Docker: Multi-Stage, Nicht-root, Healthcheck, Volume `/data`, Beispiel-`docker-compose.yml`
- [x] Test-Mailserver (`docker-compose.test.yml`, GreenMail)
- [x] CI (Lint, Typecheck, Unit-, E2E-Tests, Docker-Build mit Start-Test) und semantic-release mit GHCR-Push

### Offen

- [ ] Login + Einrichtungsassistent (Sperre nach Fehlversuchen, sichere Sitzungs-Cookies)
- [ ] Layout mit Navigation, Dark/Light/Auto (gespeichert)
- [ ] PWA: Manifest, App-Icons (PNG), Service Worker (nur App-Oberfläche)
- [ ] Seite „Was ist neu“ (CHANGELOG.md) + Version im Footer + Hinweis nach Update
- [ ] Seite „Verwendete Bibliotheken“ (beim Build aus `package-lock.json` erzeugt)
- [ ] Erstes Release 0.1.0, GHCR-Paket öffentlich stellen und mit dem Repo verknüpfen

## Bekannte Probleme

- keine
