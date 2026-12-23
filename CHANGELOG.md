# Changelog

## [1.0.2](https://github.com/rde-master/angebotssucher/compare/v1.0.1...v1.0.2) (2026-12-23)

* **deps:** bump hono from 4.13.24 to 4.13.28 ([#2](https://github.com/rde-master/angebotssucher/issues/2)) ([306f1b1](https://github.com/rde-master/angebotssucher/commit/306f1b1ed411d8e13810429033efcb37c02f9f0b))

### Fehlerbehebungen

* **security:** domutils auf gepatchte Version aktualisiert ([#3](https://github.com/rde-master/angebotssucher/issues/3)) ([07a29ce](https://github.com/rde-master/angebotssucher/commit/07a29ce742b86c1bae0c2d3010004ceae3daf8c4))

## [1.0.1](https://github.com/rde-master/angebotssucher/compare/v1.0.0...v1.0.1) (2026-12-15)

### Fehlerbehebungen

* **security:** esbuild auf gepatchte Version aktualisiert ([#1](https://github.com/rde-master/angebotssucher/issues/1)) ([05c6db7](https://github.com/rde-master/angebotssucher/commit/05c6db714c2295d1d88578669b1029c9d3f88292))

### Dokumentation

* Release 1.0.0 geprüft ([7f1b7c3](https://github.com/rde-master/angebotssucher/commit/7f1b7c3ab074475fced037276b370cf63284ffa4))

## [1.0.0](https://github.com/rde-master/angebotssucher/compare/v0.6.0...v1.0.0) (2026-12-11)

### ⚠ BREAKING CHANGES

* REST-API /api/v1, MCP-Tools und Backup-Format gelten ab
  1.0.0 als stabile Schnittstellen; inkompatible Änderungen erhöhen künftig
  die Hauptversion.

* Versandpause, gestörter Postfach-Abruf und eindeutiger Selektor; E2E-Port wählbar ([a641b69](https://github.com/rde-master/angebotssucher/commit/a641b69fa7dcc68c1f38e46d90ca1f53448132d2))

### Neue Funktionen

* Backup als ZIP herunterladen und wiederherstellen, Speicherplatz je Projekt ([49d744f](https://github.com/rde-master/angebotssucher/commit/49d744f621b79b52d7115e85f5be6e7d057e584a))
* erste stabile Version 1.0.0 ([bafb366](https://github.com/rde-master/angebotssucher/commit/bafb36662fb5fc171d164ab5973cbad659c8989c))

### Fehlerbehebungen

* MCP-Clients wie mcp-remote nicht auf die Loginseite umleiten ([a70d001](https://github.com/rde-master/angebotssucher/commit/a70d001bd33f2fdd139614cde7b84535a4a0dd40))
* Mobilansicht und Barrierefreiheit (Kontraste, Links, Tabellen) verbessert ([a3fe7fd](https://github.com/rde-master/angebotssucher/commit/a3fe7fd0447abb213c90c968ea5b1b8e9b5d204c))

## [0.6.0](https://github.com/rde-master/angebotssucher/compare/v0.5.0...v0.6.0) (2026-12-11)

* Tokens, REST-API, MCP und E2E-Abläufe für API, MCP und Widget ([b769bae](https://github.com/rde-master/angebotssucher/commit/b769baeb88390b9b4aa25bc16cd5baa8b1026fe4))

### Neue Funktionen

* Einstellungen für API & MCP mit Claude-Desktop-Konfiguration und Scriptable-Widget ([94df24a](https://github.com/rde-master/angebotssucher/commit/94df24ab1337dba2fa7abe6851e91dd56b071156))
* MCP-Server unter /mcp mit deutschsprachigen Tools ([b3e1295](https://github.com/rde-master/angebotssucher/commit/b3e129546dc822fd6d8aa1312a33e139662fd31c))
* REST-API /api/v1 mit OpenAPI-Beschreibung ([5ef4dde](https://github.com/rde-master/angebotssucher/commit/5ef4dde77952daf0fd366bb5f6462f30530707d6))
* Zugangs-Tokens für REST-API, MCP und Widget (nur gehasht gespeichert) ([b3efc2b](https://github.com/rde-master/angebotssucher/commit/b3efc2b1b6b796650c058f4e55b61c49310f0074))

### Dokumentation

* Einrichtung von Claude Desktop, REST-API und Widget; Fortschritt Phase 5 ([6765129](https://github.com/rde-master/angebotssucher/commit/6765129f485ebdefd770e9145fa6c23d39314d91))

## [0.5.0](https://github.com/rde-master/angebotssucher/compare/v0.4.0...v0.5.0) (2026-12-10)

* Preisvergleich, Hinweise, Suche, Kalender, Pushover und E2E-Ablauf Phase 4 ([10a51d3](https://github.com/rde-master/angebotssucher/commit/10a51d353d72c7b6ede5690df57059f78a09dcce))

### Neue Funktionen

* Angebote mit weiteren Kriterien, Termine und Preisvergleich im Projekt-Dashboard ([6fcdff5](https://github.com/rde-master/angebotssucher/commit/6fcdff520ccc19899fc9de16bba58348c61af590))
* globale Volltextsuche über Firmen, Kontakte, Projekte, Mails, Notizen und PDF-Text ([01f01f1](https://github.com/rde-master/angebotssucher/commit/01f01f19a0b4f0d02aadb49ac340249d59e6884e))
* Pushover-Benachrichtigungen und Kalender-Abo (ICS) ([3be8077](https://github.com/rde-master/angebotssucher/commit/3be80777356991f81c029aead7c8bbdca41d22a6))
* Startseite mit Kennzahlen, aktiven Projekten, Terminen und Aufgaben ([e449fac](https://github.com/rde-master/angebotssucher/commit/e449fac9d2407346b54b39136f0cdbd7f80ce87a))

### Dokumentation

* Fortschritt und Entscheidungen zu Phase 4 ([9ba4237](https://github.com/rde-master/angebotssucher/commit/9ba423727820ac566431cd19ef584bcb96389122))

## [0.4.0](https://github.com/rde-master/angebotssucher/compare/v0.3.0...v0.4.0) (2026-12-10)

* E2E-Ablauf Antwort abrufen, zuordnen, Angebot markieren und antworten ([c6beb1a](https://github.com/rde-master/angebotssucher/commit/c6beb1abd91f388598653afecee8e0c5e8bc458f))

### Neue Funktionen

* Angebote je Firma im Projekt (Tabelle und Service) ([d782967](https://github.com/rde-master/angebotssucher/commit/d7829672d97ce0314a5cbfada47304efe2614972))
* Eingang zum Zuordnen, Mailverlauf, PDF-Vorschau, Antworten aus der App und „Als Angebot markieren“ ([ceae4db](https://github.com/rde-master/angebotssucher/commit/ceae4dba079846fab9317a0720f631f723320c22))
* IMAP-Abruf mit Erkennung über Adresse, Domain und Header, Abwesenheitsnotizen und Bounces ([2c8f1d5](https://github.com/rde-master/angebotssucher/commit/2c8f1d5af667583d3ce2c8288ce0e07d4d349e26))

### Fehlerbehebungen

* Antworten kurz nach dem Versand trotz sekundengenauer IMAP-Zeit zuordnen ([091314e](https://github.com/rde-master/angebotssucher/commit/091314ef2460c9697fc506a4eaab8fb97863e433))

### Dokumentation

* Fortschritt und Entscheidungen zu Phase 3 ([c44cae6](https://github.com/rde-master/angebotssucher/commit/c44cae6552dab375829ee06812003ff0af6fee91))

## [0.3.0](https://github.com/rde-master/angebotssucher/compare/v0.2.0...v0.3.0) (2026-12-10)

* E2E-Versandtest und GreenMail in der CI ([52aab4e](https://github.com/rde-master/angebotssucher/commit/52aab4e1df0c17cbc41ea00eb0a6443facaf79a1))

### Neue Funktionen

* Postfach-Einstellungen, Vorlagen-Editor, Textbausteine und Versand-Assistent ([20c680b](https://github.com/rde-master/angebotssucher/commit/20c680bf763a133db6f028683a510753e96f61ea))
* Tabellen für Mails, Vorlagen und Entwürfe, verschlüsselte Zugangsdaten, Fehlerprotokoll ([289bd15](https://github.com/rde-master/angebotssucher/commit/289bd15f714ead9a093c376e24c9ee66ed573878))
* Versand über SMTP mit Warteschlange, Platzhaltern und Ablage in „Gesendet“ ([f6779a7](https://github.com/rde-master/angebotssucher/commit/f6779a79eb9643dd7c03b3d84be82f2598b64fec))

### Dokumentation

* Fortschritt und Entscheidungen zu Phase 2 ([9902cd9](https://github.com/rde-master/angebotssucher/commit/9902cd94cf628f9eb3ef3d247f9b9f28275664ef))

### Umbau

* Service Worker in eigenen Ordner mit eigener tsconfig ([3ae5af2](https://github.com/rde-master/angebotssucher/commit/3ae5af295f909822f8d49ac93f057ffdab389e2f))

## [0.2.0](https://github.com/rde-master/angebotssucher/compare/v0.1.0...v0.2.0) (2026-12-10)

* CHANGELOG.md von der Prettier-Prüfung ausnehmen ([0ad9f54](https://github.com/rde-master/angebotssucher/commit/0ad9f54c0ca642c447f8e90c0847941e0acd0e77))
* E2E-Test für Firmen und Projekte ([7ae76f0](https://github.com/rde-master/angebotssucher/commit/7ae76f0119e8a6bb1524b6d2eeafa2056b01ca26))

### Neue Funktionen

* Datenmodell und Services für Firmen, Kontakte, Projekte, Status, Notizen und Aufgaben ([1157024](https://github.com/rde-master/angebotssucher/commit/11570246db74dc4f04d49e73f899aee2d05b8a2e))
* Firmenverwaltung mit Kontakten, Suche, Filtern und Duplikatprüfung ([9a4fdcb](https://github.com/rde-master/angebotssucher/commit/9a4fdcbaf21d32a9075df1e244e413ee34a995b4))
* Gewerke und Status in den Einstellungen anpassbar ([1c25e84](https://github.com/rde-master/angebotssucher/commit/1c25e8476e017638239386a1efa98604484afffe))
* Projekte mit Firmenzuordnung je Gewerk, Status, Aufgaben, Notizen und Anhängen ([944578b](https://github.com/rde-master/angebotssucher/commit/944578b9870426450072c084d940381ab456fbd8))

### Dokumentation

* Fortschritt und Entscheidungen zu Phase 1 ([1fa7369](https://github.com/rde-master/angebotssucher/commit/1fa73697c173afc10f82cdf32c268d0b4a61b1bb))

## [0.1.0](https://github.com/rde-master/angebotssucher/compare/v0.0.0...v0.1.0) (2026-12-10)

* CI-Workflow und automatische Releases mit semantic-release und GHCR ([d1d3635](https://github.com/rde-master/angebotssucher/commit/d1d363550676991054644eb7f07930abb1826dc4))
* Docker-Image, Beispiel-Compose und Test-Mailserver ([a7ab280](https://github.com/rde-master/angebotssucher/commit/a7ab280e767e21c2911cb70695c41c113506acd8))
* E2E-Tests für Einrichtung, Anmeldung und Farbschema ([c938e3d](https://github.com/rde-master/angebotssucher/commit/c938e3dc5a8ecc184494e6467b49b1ab8fbb43fb))
* Playwright-E2E-Tests gegen den Produktionsserver ([541a08f](https://github.com/rde-master/angebotssucher/commit/541a08f1538722a06a7e6dc6d558049c027967b2))
* SQLite mit Drizzle, Migrationen beim Start, Sicherung und Healthcheck ([71c93d1](https://github.com/rde-master/angebotssucher/commit/71c93d12fcc1fb9947e742f61f44a695f8bfc208))
* SvelteKit-Grundgerüst mit TypeScript, ESLint, Prettier und Vitest ([fe21776](https://github.com/rde-master/angebotssucher/commit/fe21776f894ff3e2e191122737bb3a2afed7251d))
* Umgebungsvariablen mit Prüfung beim Start ([d512074](https://github.com/rde-master/angebotssucher/commit/d512074e45a34a7e8aa36144217f827e26c812ea))

### Neue Funktionen

* als App installierbar (Manifest, Icons, Service Worker) ([9f19ec2](https://github.com/rde-master/angebotssucher/commit/9f19ec2824369c49cf0df935289f9436a88e87f9))
* Layout mit Navigation und Farbschema Hell/Dunkel/Automatisch ([c62065f](https://github.com/rde-master/angebotssucher/commit/c62065f7c989c6f31a3c93274e27f9ce3e6da435))
* Login mit Einrichtungsassistent, Sitzungen und Sperre nach Fehlversuchen ([47d759d](https://github.com/rde-master/angebotssucher/commit/47d759da2541b5645b09fa60d029d3498e179e85))
* Seiten „Was ist neu“ und „Verwendete Bibliotheken“ ([66a3015](https://github.com/rde-master/angebotssucher/commit/66a30155eab3f6a0cd207a7c9e6b6b18bdab7695))

### Dokumentation

* Fortschritt und Entscheidungen zu Phase 0 ([658e1e5](https://github.com/rde-master/angebotssucher/commit/658e1e5ba9f821af34c7afd0625578877b559ba4))
* README, CLAUDE.md, Entscheidungen und Fortschritt ([e948461](https://github.com/rde-master/angebotssucher/commit/e948461100732f360391a782247673b97082cb5f))

Diese Datei wird von semantic-release automatisch gepflegt.
