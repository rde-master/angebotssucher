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

## 2026-12-10 – Anmeldung: scrypt, Sitzungen in der DB, Sperre global

Passwörter mit scrypt (Node-Bordmittel, keine Abhängigkeit). Sitzungstoken (256 Bit) im HttpOnly-Cookie, in der DB nur als SHA-256-Hash; 30 Tage gleitender Ablauf. Da es genau einen Benutzer gibt, zählen Fehlversuche unabhängig vom eingegebenen Benutzernamen; während der Sperre wird auch das richtige Passwort abgelehnt. Mindestlänge Passwort: 10 Zeichen.

## 2026-12-10 – Zugangsdaten mit AES-256-GCM

Schlüssel per HKDF aus `APP_SECRET`. Format `v1:iv:tag:daten`, damit später ein Schlüsselwechsel möglich ist.

## 2026-12-10 – Farbschema im Cookie

Die Wahl Dark/Light/Auto wird im Cookie `theme` gespeichert und serverseitig ins `<html data-theme>` geschrieben – kein Aufflackern beim Laden. Farben über CSS `light-dark()`.

## 2026-12-10 – Bibliotheksliste als virtuelles Vite-Modul

Ein kleines Vite-Plugin liest beim Build `package-lock.json` und stellt `virtual:bibliotheken` bereit. Keine generierte Datei im Repo, die veralten kann. Node- und SQLite-Version werden zur Laufzeit ermittelt.

## 2026-12-10 – App-Icons aus SVG per Playwright

Keine Bildbearbeitung im Container nötig: `node scripts/icons.mjs` rendert die PNGs aus `static/icon.svg`; die PNGs liegen im Repo.

## 2026-12-10 – ESLint-Regel `svelte/no-navigation-without-resolve` aus

Die App läuft immer unter `/` (keine Basis-URL); `resolve()` an jedem Link brächte nur Rauschen.

## 2026-12-10 – Status mit Automatik-Rollen

Status sind frei anpassbar. Damit Automatiken (Versand → „Angefragt“, erste Antwort → „Antwort erhalten“, „Als Angebot markieren“) auch nach dem Umbenennen funktionieren, tragen die Standardstatus eine feste Rolle. Die Automatik greift nur, wenn der aktuelle Status in der Reihenfolge davor steht und nicht als abgeschlossen gilt. Ein verwendeter Status lässt sich nur mit Ersatzstatus löschen.

## 2026-12-10 – Firma im Projekt je Gewerk

`projekt_firma` ist eindeutig je (Projekt, Firma, Gewerk). So kann eine Firma für zwei Gewerke anbieten; Preisvergleich und Budget laufen je Gewerk.

## 2026-12-10 – Freemail-Domains in den Einstellungen

Die Liste liegt als Einstellung (`mail.freieDomains`) in der DB und ist pflegbar. Freemail-Domains werden nie als Firmendomain gespeichert und nicht aus Kontaktadressen übernommen.

## 2026-12-10 – Dateien im Volume unter zufälliger ID

Dateien liegen unter `DATA_DIR/dateien/<xx>/<uuid>`; der Originalname steht nur in der DB. Uploads werden auf erlaubte Endungen, Größe (50 MB) und bei PDF/Bildern auf die Dateisignatur geprüft. Ausgeliefert wird mit `Content-Security-Policy: sandbox` und `nosniff`.

## 2026-12-10 – Editor: TipTap

Für den HTML-Editor wird TipTap 3 (ProseMirror) genutzt: schlank, ohne Cloud-Dienst, gut steuerbar (Platzhalter und Textbausteine an der Cursorposition einfügen). Das Ergebnis wird serverseitig mit sanitize-html bereinigt, bevor es gespeichert oder verschickt wird.

## 2026-12-10 – Versand-Warteschlange in der Tabelle `mail`

Ausgehende Mails werden sofort als Zeile in `mail` mit `versandStatus = warteschlange` angelegt (fertig personalisiert). Ein Hintergrundjob versendet sie seriell mit der eingestellten Pause. Bei Fehlern wird nach 1, 5 und 15 Minuten erneut versucht (insgesamt 4 Versuche), danach steht die Mail auf „fehler“ und kann im Projekt erneut gesendet oder abgebrochen werden. So überlebt die Warteschlange einen Neustart, und Verlauf und Warteschlange nutzen dieselben Daten.

## 2026-12-10 – Textbausteine per Kürzel `;kuerzel`

Im Editor wird `;kuerzel` gefolgt von einer Leertaste durch den Textbaustein ersetzt. Das Semikolon kommt in normalem Text kaum direkt vor einem Wort vor; zusätzlich gibt es eine Auswahlliste in der Werkzeugleiste.

## 2026-12-10 – Testversand wird nicht gespeichert

Ein Testversand geht mit Beispieldaten bzw. den Daten der ersten Firma und dem Präfix „[TEST]“ an die eigene Absenderadresse. Er erzeugt keine Zeile in `mail` und keine Aktivität, damit der Verlauf der Firmen sauber bleibt.

## 2026-12-10 – GreenMail in CI

Die CI startet GreenMail als Service-Container; die Mail-Integrationstests laufen dort mit `MAIL_TEST=1`. Lokal werden sie ohne laufenden Test-Mailserver übersprungen, damit `npm run verify` überall funktioniert.

## 2026-12-10 – IMAP-Abruf nur lesend und zweistufig

Ordner werden mit `EXAMINE` (nur lesend) geöffnet, damit sich der Gelesen-Status im Postfach nie ändert. Für neue Mails werden zuerst nur Umschlag und wenige Header geladen; nur Mails, die zu einer Firma, einer App-Mail oder einem Bounce passen könnten, werden vollständig geladen und verarbeitet. Der Stand wird je Ordner als UIDVALIDITY + letzte UID gespeichert; ändert sich UIDVALIDITY, wird ab dem ersten Versand neu gesucht (Duplikate verhindert die Message-ID).

Folge: Wird ein archiviertes Projekt wieder aktiv, werden Mails aus der Zeit der Archivierung nicht nachträglich übernommen.

## 2026-12-10 – Firmendomain inklusive Subdomains

Absender wie `info@mail.firma.de` werden der Firma mit Domain `firma.de` zugeordnet. Freemail-Domains zählen nie.

## 2026-12-10 – Ignorierte Mails bleiben gespeichert

Eine im Eingang ignorierte Mail bleibt mit Status „ignoriert“ in der DB, damit sie beim nächsten Abruf nicht wieder auftaucht. Sie erscheint nirgends in der Oberfläche.

## 2026-12-10 – Darstellung empfangener Mails

HTML wird beim Speichern mit sanitize-html bereinigt und in einem iframe mit `sandbox` (ohne Skripte, ohne Same-Origin) und eigener CSP angezeigt. Externe Bilder sind standardmäßig blockiert (Zählpixel) und lassen sich per Klick oder in den Einstellungen erlauben. Eingebettete Bilder (`cid:`) werden als data-URI eingesetzt, weil der Sandbox-iframe keinen Zugriff auf die Sitzung hat.

## 2026-12-10 – „Rückfrage offen“ endet mit erfolgreichem Versand

Die Markierung wird entfernt, sobald die Antwort tatsächlich gesendet wurde, nicht schon beim Einreihen. Schlägt der Versand fehl, bleibt die Rückfrage sichtbar.

## 2026-12-10 – Angebote-Tabelle bereits in Phase 3

„Als Angebot markieren“ braucht die Angebote. Tabelle `angebot` (mehrere je Firma im Projekt, genau eines „aktuell“, weitere Kriterien als JSON) und `angebot_datei` sind deshalb schon da; Bearbeiten, Kriterien und Preisvergleich folgen in Phase 4.

## 2026-12-10 – Unzustellbar: erneut senden

Nach einem Bounce lässt sich die zuletzt gesendete Mail an die Firma mit gleichem Inhalt und gleichen Anhängen an eine korrigierte Adresse erneut senden; die Markierung wird dabei entfernt.

## 2026-12-10 – Volltextsuche mit FTS5 und Triggern

Eine FTS5-Tabelle `suche` (Tokenizer `unicode61 remove_diacritics 2`, damit „muller“ auch „Müller“ findet) wird per SQL-Trigger bei jedem Insert/Update/Delete der Quelltabellen gepflegt. So bleibt der Index ohne Code in den Services aktuell. Eingaben werden als Präfix-Phrasen (`"wort"*`, höchstens 8 Wörter) gesucht, damit FTS-Syntax aus der Eingabe nie ausgewertet wird. Treffer werden serverseitig escaped, nur `<mark>` ist HTML.

## 2026-12-10 – PDF-Text per Hintergrundjob

Der Text von PDF-Anhängen wird nicht beim Empfang, sondern von einem Job alle 5 Minuten extrahiert (pdf.js, höchstens 50 Seiten / 200.000 Zeichen). Ein fehlerhaftes PDF blockiert so weder Abruf noch Upload; es bekommt leeren Text und wird nicht erneut versucht.

## 2026-12-10 – Kalender-Token nur gehasht, Adresse nur einmal sichtbar

Gespeichert wird nur der SHA-256 des Tokens. Die Abo-Adresse erscheint deshalb nur direkt nach dem Erzeugen; wer sie verliert, erzeugt eine neue (die alte wird ungültig). Die Prüfung erfolgt zeitkonstant.

## 2026-12-10 – Basis-URL für Links in Pushover und Kalender

Links nutzen `BASE_URL`, sonst den Ursprung der letzten angemeldeten Anfrage. Hintergrundjobs haben keine Anfrage; ohne beides wird die Nachricht ohne Link gesendet.

## 2026-12-10 – Termine als lokale Zeit

`termin.beginn` wird als lokale Zeit (`YYYY-MM-DDTHH:mm`, Zeitzone aus `TZ`) gespeichert, so wie das Formular sie liefert; erst der ICS-Feed rechnet in UTC um. Fristen, Erinnerungen, Aufgaben und Ablaufdaten erscheinen im Kalender als ganztägige Einträge.

## 2026-12-10 – Kriterien behalten ihren Schlüssel

Die Werte weiterer Kriterien stehen als JSON am Angebot, adressiert über einen Schlüssel. Umbenennen ändert nur den Anzeigenamen; neue Kriterien bekommen einen aus dem Namen abgeleiteten, eindeutigen Schlüssel. Gelöschte Kriterien verschwinden aus der Anzeige, die Werte bleiben in der DB.

## 2026-12-10 – Pushover-Fehler stören nie den Ablauf

Benachrichtigungen werden nach dem eigentlichen Vorgang (z. B. Zuordnung) gesendet; Fehler landen im Fehlerprotokoll und in der Pushover-Ampel, nie als Ausnahme beim Aufrufer. Die tägliche Zusammenfassung wird höchstens einmal pro Tag gesendet, auch nach einem Neustart.

## 2026-12-11 – Eine Routentabelle für REST und OpenAPI

Alle REST-Endpunkte stehen in einer Tabelle (`src/lib/server/api/rest.ts`) mit zod-Schemas für Parameter und Body. Daraus werden sowohl die Prüfung der Eingaben als auch die OpenAPI-Beschreibung (`z.toJSONSchema`) erzeugt; ein Catch-all-Endpunkt verteilt die Anfragen. So können Doku und Verhalten nicht auseinanderlaufen. Statt Swagger UI zeigt die Einstellungsseite eine schlanke Übersicht (keine zusätzliche Abhängigkeit im Browser).

## 2026-12-11 – REST-API mit denselben Rechten wie MCP

Der Plan legt die erlaubten Aktionen nur für MCP fest. Die REST-API bekommt bewusst denselben Umfang (lesen; Firmen, Kontakte, Vorlagen anlegen/ändern), damit ein verlorener Token keinen Mailversand oder Löschungen ermöglicht. Lese- und Schreiblogik liegt gemeinsam in `src/lib/server/api/` über der Service-Schicht.

## 2026-12-11 – Token-Typen getrennt

Ein Token gilt nur für seinen Typ: REST-API, MCP oder Widget (das Widget darf nur `/api/v1/widget` lesen; ein REST-Token darf es auch). Tokens tragen ein Präfix (`as_api_`, `as_mcp_`, `as_wid_`), damit sie in Konfigurationen erkennbar sind; gespeichert wird nur der SHA-256, angezeigt nur die letzten 4 Zeichen. „Zuletzt genutzt“ wird höchstens einmal pro Minute geschrieben.

## 2026-12-11 – MCP zustandslos mit JSON-Antworten

Der MCP-Server läuft im Streamable-HTTP-Modus ohne Sitzungen (`sessionIdGenerator: undefined`, JSON statt SSE): je Anfrage ein frischer Server, kein Zustand im Prozess. Das passt zu den kurzen Tool-Aufrufen und überlebt Neustarts. Gewerke werden in Tools per Name angegeben, weil KI-Clients die internen IDs nicht kennen; unbekannte Namen werden mit der Liste der vorhandenen abgelehnt.

## 2026-12-11 – Duplikatprüfung blockiert, statt still anzulegen

`firma_anlegen` (und `POST /api/v1/firmen`) legt bei möglichen Duplikaten nichts an, sondern liefert die Kandidaten (HTTP 409 bzw. `angelegt: false`). Erst ein erneuter Aufruf mit `trotzDuplikat: true` legt trotzdem an – die KI soll vorher beim Nutzer nachfragen.

## 2026-12-11 – Backup-Format und Wiederherstellung

ZIP mit `manifest.json`, `angebotssucher.db` (Online-Backup-API, daher konsistent im laufenden Betrieb) und `dateien/<xx>/<uuid>`; Dateien ungepackt (meist schon komprimiert), Erzeugung und Einlesen per Streaming (`yazl`/`yauzl`, ZIP64). Beim Wiederherstellen werden nur genau diese Eintragsnamen akzeptiert (Zielpfade werden nie aus dem Archiv übernommen), die Datenbank wird auf Integrität und Version geprüft, der aktuelle Stand wird vorher gesichert, Hintergrundjobs ruhen, bei Fehlern wird zurückgerollt. Der Upload läuft als Roh-Body (kein Multipart, kein Puffern im Speicher), geschützt durch Anmeldung, gleichen Ursprung und einen Bestätigungs-Header.

## 2026-12-11 – Speicherplatz je Projekt aus der Datenbank

Die Größen kommen aus `datei.groesse` (keine Verzeichnisdurchläufe je Anfrage). Je Projekt zählen Rohmails, Mailanhänge, Projektanhänge und Angebotsdateien; eine Datei kann in mehreren Projekten vorkommen. Der freie Platz kommt per `statfs`.

## 2026-12-11 – Barrierefreiheit per axe-core im E2E

Statt einer einmaligen Sichtprüfung prüft ein E2E-Test die Hauptseiten in hell und dunkel auf schwere und kritische WCAG-2.1-AA-Verstöße. Folgen: Links im Inhalt sind dezent unterstrichen, `--text-faint` und das dunkle Primärblau wurden kontrastreicher, Primär-Buttons haben im dunklen Theme dunkle Schrift.

## 2026-12-11 – `/.well-known/` liefert JSON-404

MCP-Clients wie `mcp-remote` fragen OAuth-Discovery ab. Die bisherige Umleitung auf die Loginseite (HTML) ließ die Verbindung scheitern. Alles unter `/.well-known/` beantwortet die App jetzt mit einem JSON-404; der Client nutzt dann den Bearer-Token aus der Konfiguration.

## 2026-12-11 – Release 1.0.0

Die Definition of Done ist bis auf die Bestätigung auf echten Geräten (iPhone-PWA/Widget, Claude Desktop auf dem Mac) durch Tests belegt. Die Regel „BREAKING CHANGE → Minor“ wurde aus `.releaserc.json` entfernt; der Commit mit `BREAKING CHANGE` setzt 1.0.0. REST-API `/api/v1`, MCP-Tools und Backup-Format gelten ab jetzt als stabile Schnittstellen nach SemVer.
