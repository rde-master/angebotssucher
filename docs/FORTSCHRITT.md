# Fortschritt

Aktuelle Phase: **4 – Angebote & Dashboards** (in Arbeit)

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

- [x] Login + Einrichtungsassistent (Sperre nach Fehlversuchen einstellbar, sichere Sitzungs-Cookies, Passwort ändern)
- [x] Layout mit Navigation (Desktop-Seitenleiste, mobiles Menü), Dark/Light/Auto (Cookie)
- [x] PWA: Manifest, App-Icons (PNG), Service Worker (nur App-Oberfläche)
- [x] Seite „Was ist neu“ (CHANGELOG.md) + Version im Footer + einmaliger Hinweis nach Update
- [x] Seite „Verwendete Bibliotheken“ (beim Build aus `package-lock.json` erzeugt)

- [x] Release 0.1.0 geprüft: Image in GHCR öffentlich und mit dem Repo verknüpft, startet mit `docker-compose.yml`

## Phase 1 – Stammdaten

- [x] Firmen: Name, Gewerke, Anschrift, Website, Telefon, Domains, Bewertung, Favorit; Suche und Filter
- [x] Duplikatprüfung (Name, Domain, E-Mail) beim Anlegen
- [x] Kontakte mit Anrede/Titel, Hauptkontakt; Briefanrede `{{anrede}}`; Domain wird aus der Mailadresse übernommen (außer Freemail)
- [x] Gewerke als pflegbare Liste (Standardliste beim ersten Start)
- [x] Projekte mit Beschreibung, Adresse, Antwortfrist, Budget gesamt und je Gewerk, Status aktiv/abgeschlossen/archiviert, Anhänge
- [x] Firmen dem Projekt zuordnen (mit Gewerk, gefiltert nach Gewerk), Status je Firma (Tabelle und Kacheln)
- [x] Status anpassbar (Name, Farbe, Reihenfolge, „gilt als abgeschlossen“, Automatik-Rollen)
- [x] Notizen an Projekt, Firma, Firma im Projekt (Markdown); Aufgaben je Projekt; Aktivitäts-Timeline

- [x] Release 0.2.0 geprüft: Image startet mit `docker-compose.yml`

## Phase 2 – Vorlagen & Versand

- [x] Postfach-Einstellungen (IMAP/SMTP, Zugangsdaten verschlüsselt) mit Verbindungstest und „Gesendet“-Ordner-Erkennung
- [x] Absenderdaten und Signatur (HTML)
- [x] Vorlagen mit HTML-Editor (TipTap), Typen, Platzhaltern, Warnung bei unbekannten Platzhaltern, Standard-Anhängen, Duplizieren
- [x] Textbausteine mit Kürzel (`;kuerzel` + Leertaste im Editor)
- [x] Versand-Assistent: Firmenauswahl, Empfänger je Firma, Vorlage, Anhänge mit Gesamtgröße, Vorschau je Firma
- [x] Warteschlange mit einstellbarer Pause, Fortschrittsanzeige, Wiederholung bei Fehlern, Abbrechen/erneut senden
- [x] Je Firma eine eigene Mail (kein CC zwischen Firmen), eigene Message-ID, Ablage per IMAP-APPEND in „Gesendet“
- [x] Testversand an die eigene Adresse ([TEST], wird nicht gespeichert)
- [x] Entwürfe mit automatischem Speichern; Übersicht unter „Entwürfe“
- [x] Status „Angefragt“ und Anfragedatum automatisch nach dem Versand
- [x] Verbindungsstatus (Ampeln im Footer) und Fehlerprotokoll (Zugangsdaten geschwärzt, 90 Tage)
- [x] Integrationstest gegen GreenMail (auch in CI), E2E-Test „Postfach einrichten → Vorlage → Versand“

- [x] Release 0.3.0 geprüft: Image startet mit `docker-compose.yml`

## Phase 3 – Empfang & Verlauf

- [x] IMAP-Abruf als Hintergrundjob (Intervall einstellbar) und „Jetzt abrufen“; Ordner nur lesend geöffnet, keine Flags verändert
- [x] Erkennung über Kontaktadresse, Firmendomain (auch Subdomains, ohne Freemail) und `In-Reply-To`/`References`
- [x] Nur aktive Projekte und nur Mails seit dem ersten Versand; private Mails werden nicht gespeichert
- [x] Eingang zum Zuordnen mit Vorschlag, Absender optional als Kontakt speichern, Ignorieren
- [x] Mailverlauf je Firma im Projekt (gesendet/empfangen, Anhänge, Notizen), Mailansicht mit bereinigtem HTML in Sandbox
- [x] Externe Bilder blockiert (per Klick oder Einstellung ladbar), eingebettete Bilder werden angezeigt
- [x] PDF-Vorschau mit pdf.js
- [x] Antworten aus der App mit Vorlage, Zitat, korrekten Headern und automatischem Entwurf
- [x] Notizen an Mails
- [x] „Als Angebot markieren“ (Angebot mit Betrag, Datum, gültig bis; Status optional „Angebot liegt vor“)
- [x] Abwesenheitsnotizen (Markierung, Rückkehrdatum, kein Statuswechsel) und unzustellbare Mails (Markierung, erneut senden)
- [x] „Rückfrage offen“ an Mail/Firma, wird beim Antworten aus der App entfernt
- [x] Statusautomatik „Antwort erhalten“, neue Mails im Projekt-Dashboard, Hinweis bei anhaltenden IMAP-Fehlern
- [x] Tests: Erkennung (Unit), Zuordnung (Unit), Abruf gegen GreenMail, E2E „Antwort abrufen → zuordnen → Angebot → antworten“

- [x] Release 0.4.0 geprüft: Image startet mit `docker-compose.yml`

## Phase 4 – Angebote & Dashboards

- [x] Angebote erfassen und bearbeiten (Brutto Pflicht, netto/MwSt., Datum, gültig bis, PDF), mehrere je Firma, eines „aktuell“
- [x] Weitere Kriterien je Angebot frei pflegbar (Text, Zahl, Datum, Sterne; Reihenfolge), Werte in Formular und Vergleich
- [x] Preisvergleich je Gewerk (Brutto, aktuelles Angebot): Balken mit Budgetlinie, günstigstes markiert, Differenz in € und %, über/unter Budget farbig, Kriterien als Zeilen, Filter nach Gewerk
- [x] Termine je Firma im Projekt (Besichtigung, Telefonat, Vor-Ort, Sonstiges)
- [x] Projekt-Dashboard mit Fristen & Erinnerungen (Antwortfrist, „Keine Antwort“ nach X Tagen mit Nachfassen per Klick, ablaufende Angebote) und anstehenden Terminen
- [x] Startseite: Kennzahlen, aktive Projekte mit Fortschritt, „Zu erledigen“, nächste Termine, letzte Aktivitäten
- [x] Pushover (Antwort, Eingang, unzustellbar, tägliche Zusammenfassung zur einstellbaren Uhrzeit, IMAP-Störung), je Art abschaltbar, Testnachricht, Ampel im Footer
- [x] Kalender-Abo (ICS) mit geheimem Token, nur gehasht gespeichert, neu erzeugbar/abschaltbar
- [x] Globale Suche (FTS5, `/` bzw. Strg/Cmd+K) über Firmen, Kontakte, Projekte, Mails, Notizen, Dateinamen und PDF-Text, gruppiert mit Hervorhebung
- [x] Aktueller Preis in der Projektliste der Firmenseite
- [x] Tests: Preisvergleich, Nachfassen, Ablauf, Suche, Kalender, Pushover (Unit, `fetch` gemockt), Kriterien; E2E „Angebote → Vergleich → Termin → ICS → Suche → Kriterium“

- [x] Release 0.5.0 geprüft: Image startet mit `docker-compose.yml`

## Phase 5 – API & MCP

- [x] Zugangs-Tokens (REST-API, MCP, Widget) in den Einstellungen erstellen und widerrufen; nur SHA-256 gespeichert, Klartext einmalig angezeigt
- [x] REST-API `/api/v1` (Projekte, Status, Vergleich, Erinnerungen, Mailverlauf, Termine, Suche lesen; Firmen, Kontakte, Vorlagen anlegen/ändern) mit Duplikatprüfung und Platzhalter-Warnung
- [x] OpenAPI 3.1 unter `/api/v1/openapi.json`, aus derselben Routentabelle erzeugt; Übersicht in den Einstellungen
- [x] MCP-Server `/mcp` (Streamable HTTP, zustandslos) mit 20 deutschsprachigen Tools; Änderungen „über KI“ in der Timeline
- [x] Kopierbarer Konfigurationsblock für Claude Desktop (`mcp-remote`) und Befehl für Claude Code
- [x] Scriptable-Widget (klein/mittel) mit eingesetzter Adresse und Widget-Token, Endpunkt `/api/v1/widget`
- [x] Tests: Tokens, REST (Rechte, Fehler, Duplikate, OpenAPI), MCP (Tools, Duplikate, Quelle); E2E „Token → API → Widerruf“, „MCP-Konfig → Tool-Aufruf“, „Widget“

## Bekannte Probleme

- keine
