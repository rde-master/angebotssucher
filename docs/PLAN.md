# Angebotssucher – Projektplan & Anweisungen für den KI-Agenten

> Diese Datei ist die vollständige Vorgabe für die Entwicklung. Der Entwicklungs-Agent (Claude Code auf dem code-server) setzt das Projekt **selbständig** um: Repo anlegen, entwickeln, testen, versionieren, veröffentlichen. Wenn etwas hier nicht geregelt ist, trifft der Agent eine sinnvolle Entscheidung und dokumentiert sie in `docs/ENTSCHEIDUNGEN.md`.

---

## 1. Ziel

**Angebotssucher** ist eine selbst gehostete Web-App für den privaten Gebrauch. Damit holt man bei mehreren Firmen (z. B. Handwerkern für ein Bauvorhaben) Angebote per E-Mail ein und behält den Überblick.

Kernablauf:

1. Firmen anlegen (global, wiederverwendbar).
2. Projekt anlegen (z. B. „Dachsanierung 2027“) und Firmen zuordnen.
3. Vorlage auswählen → je Firma eine eigene E-Mail mit Anhängen verschicken.
4. Antworten werden im Postfach erkannt und der Firma im Projekt zugeordnet.
5. Mailverlauf, Notizen, Angebotspreis und Status pro Firma pflegen.
6. Projekt-Dashboard zeigt Status, Preisvergleich, Fristen und Aktivitäten.
7. Eine KI kann über MCP Firmen anlegen, Vorlagen erstellen und den Stand abfragen.

Ausdrücklich **keine** Ausschreibungssoftware (kein GAEB, kein Leistungsverzeichnis).

---

## 2. Rahmenbedingungen

| Thema         | Festlegung                                                                                                                              |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Name          | Angebotssucher                                                                                                                          |
| Repo          | `github.com/rde-master/angebotssucher`, **öffentlich**                                                                                  |
| Lizenz        | **MIT**                                                                                                                                 |
| Betrieb       | Docker-Container, intern (LAN/VPN per Tailscale), HTTPS über den vorhandenen Nginx Proxy Manager                                        |
| Deployment    | Image in GHCR (`ghcr.io/rde-master/angebotssucher`), **öffentlich**, Stack per Git über Dockhand mit Tag `latest` (Updates automatisch) |
| Nutzer        | Ein Nutzer (lokaler Login)                                                                                                              |
| Datenbank     | SQLite im Volume                                                                                                                        |
| Sprache UI    | Nur Deutsch                                                                                                                             |
| Design        | Dark / Light / Auto (Wahl wird gespeichert), responsive, Desktop als Hauptansicht                                                       |
| Versionierung | SemVer automatisch aus Conventional Commits, `CHANGELOG.md`, Changelog in der App                                                       |
| Agent-Rechte  | Komplett selbständig inkl. Repo anlegen, Commits/Releases auf `main` ohne Rückfrage                                                     |

---

## 3. Funktionen im Detail

### 3.1 Login & Sicherheit

- Lokaler Login (Benutzername + Passwort). Erster Start: Einrichtungsassistent legt den Account an.
- Kein 2FA. Sperre nach z. B. 5 Fehlversuchen für 15 Minuten (einstellbar).
- Sitzungen per sicherem Cookie (HttpOnly, SameSite=Lax, `Secure` wenn hinter HTTPS).
- Zugangsdaten (IMAP/SMTP-Passwort, Pushover-Token) werden mit einem `APP_SECRET` aus der Umgebung verschlüsselt in der DB gespeichert.
- Eingehende HTML-Mails werden **bereinigt** dargestellt (Sanitizer, Skripte entfernt, externe Bilder standardmäßig blockiert, per Klick ladbar).

### 3.2 E-Mail-Konto

- **Ein bestehendes Postfach** per IMAP (Empfang) und SMTP (Versand). Konfiguration in den Einstellungen mit „Verbindung testen“.
- Gesendete Mails werden zusätzlich per IMAP-APPEND in den „Gesendet“-Ordner des Postfachs gelegt (abschaltbar), damit sie auch im normalen Mailprogramm sichtbar sind.
- Abruf **alle 5 Minuten**, Intervall einstellbar, zusätzlich Button „Jetzt abrufen“.
- **Ordner wählbar**: In den Einstellungen legt man fest, welche IMAP-Ordner nach Antworten durchsucht werden (Standard: Posteingang), z. B. wenn Filterregeln Mails in Unterordner verschieben.
- Mails, die du außerhalb der App an Firmen schickst (Handy, normales Mailprogramm), werden **nicht** übernommen. Der „Gesendet“-Ordner wird nicht gelesen.
- Die App **verändert keine fremden Mails** im Postfach: kein Löschen, kein Verschieben, keine Änderung des Gelesen-Status.

### 3.3 Erkennung & Zuordnung von Antworten

Die App betrachtet nur Mails, die seit dem ersten Versand eines **aktiven** Projekts eingegangen sind. Mails zu abgeschlossenen oder archivierten Projekten werden ignoriert. Ein Projekt lässt sich aber wieder auf „aktiv“ setzen.

1. **Absenderadresse/Domain**: Passt der Absender zur Mailadresse eines Kontakts oder zur hinterlegten Domain einer Firma, wird die Mail dieser Firma zugeordnet.
   - Ist die Firma in **genau einem** aktiven Projekt angefragt, wird die Mail direkt diesem Projekt zugeordnet.
   - Ist die Firma in **mehreren** aktiven Projekten angefragt, entscheiden die Header `In-Reply-To`/`References` über das Projekt. Ohne Treffer landet die Mail im Eingang und man wählt das Projekt aus.
2. **Unbekannter Absender, aber Antwort auf eine App-Mail** (über `In-Reply-To`/`References` erkannt): Die Mail landet im **Eingang zum Zuordnen**. Beim Zuordnen kann man die Absenderadresse direkt als neuen Kontakt der Firma speichern.
3. **Alle anderen Mails werden ignoriert.** Private Mails tauchen in der App nicht auf.

- Freie Domains (gmail.com, web.de, gmx.de, t-online.de, outlook.com …) werden **nicht** als Firmendomain verwendet. Dort zählt nur die exakte Adresse. Die Liste ist pflegbar.
- Jede Mail wird über ihre Message-ID nur einmal gespeichert (keine Duplikate).
- **Abwesenheitsnotizen erkennen** (z. B. Header `Auto-Submitted`, `X-Autoreply`, `Precedence: auto_reply`, typische Betreffe wie „Abwesenheit“, „Out of Office“, „Automatische Antwort“): Die Mail kommt in den Verlauf und wird als „Automatische Antwort“ markiert. Den Status ändert sie **nicht**. Rückkehrdatum, falls erkennbar, als Hinweis anzeigen.
- **Unzustellbare Mails erkennen** (Bounces/DSN, z. B. `multipart/report`, Absender `MAILER-DAEMON`/`postmaster`): Über die enthaltene Original-Message-ID wird die Firma im Projekt ermittelt. Die Firma erhält eine deutliche Markierung „Unzustellbar“ mit Grund und betroffener Adresse, dazu einen Hinweis im Dashboard und per Pushover. Der Status bleibt unverändert. Nach dem Korrigieren der Adresse lässt sich die Mail erneut senden.

### 3.4 Firmen

- Global angelegt, in beliebig vielen Projekten nutzbar.
- Felder: Name, Gewerk(e)/Kategorie(n), Anschrift, Website, Telefon, Domain(s), Bewertung (1–5 Sterne), Favorit, Notizen (global).
- **Mehrere Kontakte** pro Firma: Anrede (Herr/Frau/keine), Titel, Vorname, Nachname, Rolle, E-Mail, Telefon, Hauptkontakt-Markierung. Daraus entsteht `{{anrede}}` (z. B. „Sehr geehrter Herr Müller“). Ohne Ansprechpartner lautet sie „Sehr geehrte Damen und Herren“.
- Gewerke als pflegbare Liste (Dach, Fenster, Elektro, Sanitär, Heizung, Maler …).
- Firmenansicht zeigt alle Projekte, in denen die Firma vorkommt, mit Status und Preisen.
- Suche und Filter (Gewerk, Favorit, Bewertung).

### 3.5 Projekte

- **Aufgaben je Projekt**: einfache Checkliste (Text, optional Fälligkeitsdatum, erledigt-Haken), z. B. „Pläne beim Architekten holen“. Offene/fällige Aufgaben erscheinen im Projekt-Dashboard, fällige auch auf der Startseite und im Kalender-Feed.
- Felder: Titel, Beschreibung, Adresse/Objekt, Antwortfrist, **Budget (brutto, optional, je Projekt und optional je Gewerk)**, Status (aktiv/abgeschlossen/archiviert), Projekt-Anhänge (Pläne, Fotos), Notizen.
- Firmen zum Projekt hinzufügen (auch gefiltert nach Gewerk). Beim Hinzufügen wird festgelegt, **für welches Gewerk** die Firma in diesem Projekt angefragt wird (Auswahl aus den Gewerken der Firma, vorausgewählt, wenn sie nur eines hat). Soll eine Firma für zwei Gewerke anbieten, wird sie zweimal mit je einem Gewerk hinzugefügt. Preisvergleich und Budget je Gewerk richten sich nach dieser Zuordnung.
- Pro **Firma im Projekt**:
  - Status (siehe 3.6)
  - **Mehrere Angebote je Firma** (z. B. überarbeitetes Angebot oder Varianten), je Angebot: Bezeichnung, Betrag brutto (Pflicht), optional netto/MwSt, gültig bis, Datum, verknüpfte Angebots-PDF(s). Genau ein Angebot ist als **„aktuell“** markiert und zählt im Vergleich. Ältere Angebote bleiben sichtbar.
    - **Weitere Kriterien je Angebot** (alle optional): frühester Start, Dauer, Gewährleistung, Zahlungsbedingungen, Bauchgefühl (1–5). Die Liste der Kriterien ist in den Einstellungen erweiterbar (Typ: Text, Zahl, Datum, Bewertung).
  - **Termine** (Besichtigung, Telefonat, Vor-Ort-Termin, Sonstiges) mit Datum/Uhrzeit, Ort und Notiz
  - Notizen (z. B. „Telefonat am 12.12., Besichtigung vereinbart“)
  - Erinnerungsdatum
  - vollständiger Mailverlauf

### 3.6 Status

- Standardliste: **Vorgemerkt → Angefragt → Antwort erhalten → Angebot liegt vor → Abgesagt (Firma) / Abgelehnt (von mir) → Beauftragt**
- In den Einstellungen **änderbar**: umbenennen, Farbe, Reihenfolge, neue Status, „gilt als abgeschlossen“-Markierung.
- Automatik: Versand setzt „Angefragt“, erste eingehende Antwort setzt „Antwort erhalten“ (nur wenn der Status noch davor steht). Manuelles Ändern ist jederzeit möglich.

### 3.7 Vorlagen

- Betreff und Text mit **HTML-Editor** (WYSIWYG, Text-Alternative wird automatisch erzeugt).
- **Platzhalter**, z. B.: `{{firma}}`, `{{ansprechpartner}}`, `{{anrede}}`, `{{projekt}}`, `{{projekt_adresse}}`, `{{frist}}`, `{{mein_name}}`, `{{datum}}`. Der Editor hat eine Liste zum Einfügen und warnt bei unbekannten Platzhaltern.
- **Standard-Anhänge** an der Vorlage. Zusätzlich lassen sich Projekt-Anhänge beim Versand auswählen.
- **Zentrale Signatur** (HTML), wird automatisch angehängt, pro Vorlage abschaltbar.
- **Eigene Absenderdaten** in den Einstellungen (Name, Anschrift, Telefon, Absender-Anzeigename) liefern `{{mein_name}}`, `{{meine_adresse}}`, `{{mein_telefon}}`.
- Vorlagentypen: Anfrage, Nachfassen/Erinnerung, Absage, Auftrag, Sonstiges.
- Vorlagen duplizieren, Vorschau mit Beispieldaten.

### 3.8 Versand

- Im Projekt Firmen auswählen → Vorlage wählen → Anhänge wählen → **Vorschau je Firma** (mit ersetzten Platzhaltern) → Senden.
- **Jede Firma bekommt eine eigene Mail** (keine Sammelmail, kein CC/BCC zwischen Firmen).
- Empfänger ist der Hauptkontakt, weitere Kontakte sind auswählbar.
- Eine eigene Message-ID wird erzeugt und gespeichert, damit Antworten erkannt werden.
- Warteschlange mit Wiederholung bei Fehlern. Fehler werden sichtbar angezeigt.
- Prüfung der Anhanggröße mit Warnung (Grenze einstellbar, Standard 20 MB).
- **Testversand an mich**: Bei Vorlagen und in der Versandvorschau gibt es den Button „Testversand an mich“. Er schickt die Mail mit echten oder Beispieldaten und allen Anhängen an die eigene Absenderadresse. Der Betreff erhält das Präfix „[TEST]“. Ein Testversand ändert keinen Status und erscheint nicht im Verlauf einer Firma.
- **Versandpause**: Beim Versand an mehrere Firmen wartet die Warteschlange zwischen zwei Mails eine einstellbare Zeit (Standard 5 Sekunden), damit der Mailanbieter nicht drosselt. Der Fortschritt wird angezeigt („3 von 8 gesendet“).

### 3.9 Mailverlauf & Antworten

- Chronologischer Verlauf je Firma im Projekt: gesendet/empfangen, Anhänge, PDF-Vorschau direkt in der App.
- **Aus der App antworten**: Antworten-Button im Verlauf, optional mit Vorlage. Die Antwort geht per SMTP mit korrekten `In-Reply-To`/`References` raus und wird gespeichert.
- Anhang per Klick **„Als Angebot markieren“**: Er wird dem Angebot der Firma zugeordnet, und der Status kann direkt auf „Angebot liegt vor“ gesetzt werden.
- **Notizen an einzelnen Mails**.
- **Rückfrage offen**: Eine eingegangene Mail lässt sich per Klick als „Rückfrage offen“ markieren (die Firma will etwas wissen). Die Markierung erscheint an der Firma im Projekt und im Dashboard. Sie wird **automatisch entfernt**, sobald du aus der App auf diese Mail bzw. diese Firma im Projekt antwortest, und lässt sich auch manuell entfernen.
- **Entwürfe**: Angefangene Mails (Anfragen und Antworten) werden automatisch als Entwurf gespeichert und lassen sich später weiterschreiben. Eine Entwurfsliste gibt es je Projekt und global.
- **Textbausteine**: Kurze, pflegbare Textstücke (mit Platzhaltern), die sich im Editor beim Schreiben/Antworten per Auswahl oder Kürzel einfügen lassen. Sie werden in den Einstellungen verwaltet.
- Mails und Anhänge werden lokal gespeichert (Volume), auch wenn sie im Postfach gelöscht werden.

### 3.10 Notizen

Möglich an: **Projekt**, **Firma (global)**, **Firma im Projekt**, **einzelner Mail**. Markdown-Text mit Zeitstempel und bearbeitbar. Notizen erscheinen in der Aktivitäts-Timeline.

### 3.11 Erinnerungen / Nachfassen

- Pro Projekt eine Antwortfrist und pro Firma ein optionales eigenes Erinnerungsdatum.
- Hat eine Firma X Tage nach dem Versand nicht geantwortet (Standard 7, einstellbar), erscheint ein Hinweis im Dashboard. Mit einem Klick lässt sich eine **Nachfass-Vorlage** verschicken, aber **nie automatisch**.
- Hinweis auf ablaufende Angebote („gültig bis“ in weniger als 7 Tagen).

### 3.12 Benachrichtigungen

- **Pushover**: bei neuer zugeordneter Antwort, bei neuen Mails im Eingang zum Zuordnen, bei unzustellbaren Mails und bei fälligen Erinnerungen, Terminen und Aufgaben (täglich gebündelt, Uhrzeit einstellbar, Standard 8:00). Jede Art ist einzeln abschaltbar.

### 3.13 Dashboards

**Startseite (global):** aktive Projekte mit Fortschritt, Eingang zum Zuordnen (Anzahl), offene Rückfragen, unzustellbare Mails, fällige Erinnerungen und Aufgaben, nächste Termine, letzte Aktivitäten.

**Projekt-Dashboard:**

- **Status-Übersicht je Firma** (Tabelle/Kanban-artige Kacheln, nach Status gruppiert, farbig)
- **Preisvergleich** (nach **Brutto**, jeweils das aktuelle Angebot je Firma): Angebote nebeneinander, günstigstes markiert, Differenz in € und %, Filter nach Gewerk (ein Projekt kann mehrere Gewerke haben, dann erfolgt der Vergleich pro Gewerk). Die weiteren Kriterien erscheinen als zusätzliche Zeilen. Ist ein **Budget** hinterlegt, zeigt der Vergleich je Angebot über/unter Budget in € und % (farbig) und eine Budgetlinie.
- **Anstehende Termine**
- **Offene Fristen & Erinnerungen**
- **Aktivitäts-Timeline**: Mails, Notizen, Statusänderungen

### 3.14 Changelog in der App

- Seite „Was ist neu“ zeigt `CHANGELOG.md` gerendert an. Die Versionsnummer steht im Footer.
- Nach einem Update erscheint einmalig ein Hinweis „Neu in Version x.y.z“.

### 3.15 Backup

- Button **„Backup herunterladen“**: ZIP mit konsistenter SQLite-Kopie (Online-Backup-API) und allen Anhängen.
- **Wiederherstellen** aus ZIP in den Einstellungen, mit Sicherheitsabfrage.
- Zusätzlich sichert Proxmox das Volume. Die App muss dafür nichts tun, aber das Datenverzeichnis ist im README dokumentiert.

### 3.16 Kalender-Feed (ICS)

- Abonnierbarer Kalender (z. B. fürs iPhone) mit **Terminen, Antwortfristen, Erinnerungen und Ablaufdaten von Angeboten**.
- Da Kalender-Apps keine Token-Header senden: Die URL enthält einen **geheimen, langen Token** (`/kalender/<token>.ics`). Der Token lässt sich in den Einstellungen neu erzeugen (der alte wird ungültig) und ist auf diesen Feed beschränkt (nur lesend).
- Jeder Eintrag enthält einen Link zurück zur Firma im Projekt.

### 3.17 Globale Suche

- Ein Suchfeld oben in der App (Tastenkürzel `/` bzw. `Strg/Cmd+K`), durchsucht **Firmen, Kontakte, Projekte, Mails (Betreff + Text), Notizen und Anhänge** (Dateiname, bei PDFs auch der Textinhalt, falls extrahierbar).
- Umsetzung mit SQLite FTS5. Ergebnisse sind nach Typ gruppiert und Treffer hervorgehoben.

### 3.18 Verbindungsstatus, Fehlerprotokoll & Speicherplatz

- **Verbindungsstatus** (Einstellungen und kompakt im Footer bzw. auf der Startseite): IMAP, SMTP und Pushover jeweils mit Ampel (OK / Warnung / Fehler), Zeitpunkt des letzten erfolgreichen Abrufs bzw. Versands und letzter Fehlermeldung. Ist der Abruf länger als 3 Intervalle fehlgeschlagen, erscheint ein deutlicher Hinweis in der App und einmalig per Pushover (falls Pushover funktioniert).
- **Fehlerprotokoll**: eigene Seite mit Fehlern und Warnungen (Zeit, Bereich, Meldung, Details aufklappbar), z. B. Anmeldung am Postfach fehlgeschlagen, Versand fehlgeschlagen, Mail nicht lesbar. Filter nach Bereich, Einträge älter als 90 Tage werden automatisch gelöscht. Passwörter und Tokens erscheinen nie im Protokoll.
- **Speicherplatz-Anzeige**: belegter Platz im Volume, aufgeteilt in Datenbank, Mails und Anhänge, insgesamt und **je Projekt**, dazu freier Platz auf dem Datenträger. Warnung, wenn weniger als 10 % frei sind.

### 3.19 Als App installierbar (PWA)

- Web-App-Manifest, App-Icon und Service Worker, damit sich die App auf dem iPhone-Homescreen und am Desktop wie eine App installieren lässt (Vollbild, eigener Name „Angebotssucher“).
- Der Service Worker speichert nur die App-Oberfläche zwischen, **keine Daten offline**.

### 3.20 Scriptable-Widget (iPhone)

- **Ein fertiges Scriptable-Skript**, das die App auf einer eigenen Seite zum Kopieren anbietet (Kopier-Button). Die App-Adresse und ein Widget-Token sind darin bereits eingesetzt.
- Inhalt fest: **Anzahl offener Antworten** (angefragt, noch keine Antwort), **nächste Termine**, **Anzahl im Eingang zum Zuordnen**, dazu offene Rückfragen. Unterstützt die Größen klein und mittel. Tippen öffnet die App.
- Daten kommen über einen eigenen, nur lesenden API-Endpunkt (`/api/v1/widget`) mit eigenem Token-Typ „Widget“.
- Hinweis in der Doku: Das Widget funktioniert nur im Heimnetz oder per Tailscale, da die App intern läuft.

### 3.21 Verwendete Bibliotheken

- Eigene Seite **„Verwendete Bibliotheken“** (erreichbar über den Footer und die Changelog-Seite), auf der **alle in der App verwendeten Bibliotheken mit Versionsnummer** stehen.
- Die Liste wird **automatisch beim Build** aus den installierten Paketen erzeugt (z. B. aus `package-lock.json`), nicht von Hand gepflegt. So stimmt sie immer mit der ausgelieferten Version überein.
- Angezeigt werden die direkten Abhängigkeiten, getrennt nach Laufzeit und Entwicklung. Über einen Umschalter lassen sich auch die indirekten Abhängigkeiten einblenden. Dazu kommen Suche/Filter und die Versionen von Node.js und SQLite.

---

## 4. REST-API & MCP

### 4.1 REST-API

- Unter `/api/v1`, Authentifizierung per **API-Token** (Bearer). Tokens werden in den Einstellungen erstellt und widerrufen, gespeichert wird nur der Hash.
- Vollständige OpenAPI-Beschreibung unter `/api/v1/openapi.json` und eine Doku-Seite.
- Die Weboberfläche und der MCP-Server nutzen dieselbe Service-Schicht.

### 4.2 MCP-Server

- **Streamable HTTP** im selben Container unter `/mcp`, Authentifizierung per API-Token (eigener Token-Typ „MCP“).
- **Erlaubt:**
  - Firmen und Kontakte anlegen, ändern, suchen (inkl. Gewerk, Domain, Bewertung)
  - Vorlagen anlegen, ändern, auflisten (inkl. Platzhalter-Prüfung)
  - Projekte, Firmen im Projekt, Status, Angebote, Mailverlauf, Notizen und Erinnerungen **lesen** (z. B. „Wer hat noch nicht geantwortet?“, „Welches Angebot ist am günstigsten?“)
- **Nicht erlaubt:** Mails versenden, Status/Angebote ändern, löschen, Einstellungen ändern.
- Tools mit klaren deutschen Beschreibungen, z. B. `firma_anlegen`, `firma_suchen`, `kontakt_hinzufuegen`, `vorlage_erstellen`, `vorlagen_auflisten`, `projekte_auflisten`, `projekt_status`, `angebote_vergleichen`, `mailverlauf_lesen`.
- Doppelte Firmen vermeiden: `firma_anlegen` prüft Name/Domain und meldet mögliche Duplikate.
- Alle MCP-Änderungen erscheinen in der Aktivitäts-Timeline mit Kennzeichnung „über KI“.
- Lesend auch Termine, Aufgaben und weitere Angebotskriterien.
- **Ziel-Client: Claude Desktop auf dem Mac.** Da die App nur intern erreichbar ist, wird sie in Claude Desktop **lokal** über die Konfigurationsdatei eingebunden (z. B. per `npx mcp-remote https://<adresse>/mcp --header "Authorization: Bearer <token>"`), nicht als Connector über claude.ai. Die App zeigt in den Einstellungen einen fertigen, kopierbaren Konfigurationsblock für `claude_desktop_config.json` an (Adresse und Token eingesetzt).
- README enthält die Einrichtungsanleitung für Claude Desktop und zusätzlich einen kurzen Hinweis für Claude Code.

---

## 5. Technik (Empfehlung, der Agent darf begründet abweichen)

- **TypeScript** durchgehend, Node.js LTS
- **SvelteKit** (adapter-node) für UI + Server, oder Backend **Fastify** + Frontend **Vite/Svelte**. Der Agent entscheidet und dokumentiert die Wahl.
- **SQLite** mit **Drizzle ORM** und Migrationen beim Start
- Mail: **imapflow** (IMAP), **nodemailer** (SMTP), **mailparser**
- HTML-Editor: z. B. TipTap; Sanitizer: DOMPurify/sanitize-html
- PDF-Vorschau: pdf.js
- MCP: offizielles `@modelcontextprotocol/sdk`
- Tests: Vitest (Unit/Integration), Playwright (wichtige Abläufe), Mail-Tests gegen einen Test-Mailserver im Compose (z. B. GreenMail oder Mailpit + IMAP)
- Hintergrundjobs (Abruf, Versand-Warteschlange, Erinnerungen) im selben Prozess

### Konfiguration (Umgebungsvariablen)

`APP_SECRET` (Pflicht), `TZ` (Standard Europe/Berlin), `PORT` (Standard 3000), `DATA_DIR` (Standard `/data`), `BASE_URL`, `LOG_LEVEL`. Alles andere wird in der App eingestellt.

### Docker

- Ein Image, Multi-Stage-Build, läuft als Nicht-root-Benutzer, Healthcheck `/health`.
- Volume `/data` (Datenbank, Anhänge, Mails).
- Beispiel-`docker-compose.yml` im Repo für Dockhand.

---

## 6. Versionierung, Releases, Changelog

- **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `BREAKING CHANGE`). Commit-Nachrichten auf Deutsch, Präfix englisch.
- **semantic-release** (oder release-please) per GitHub Actions auf `main`:
  - Version berechnen, Git-Tag, GitHub-Release, `CHANGELOG.md` aktualisieren
  - Docker-Image bauen und nach GHCR pushen mit Tags `x.y.z`, `x.y`, `latest`
- CI bei jedem Push: Lint, Typecheck, Tests, Docker-Build.
- Startversion `0.1.0`. Ab dem ersten vollständig nutzbaren Stand `1.0.0`.

---

## 7. Umsetzung in Phasen

Jede Phase endet mit einem **lauffähigen, getesteten** Stand, der als Release veröffentlicht wird.

| Phase                         | Inhalt                                                                                                                                                                                                                                                                       |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **0 – Grundgerüst**           | Repo `rde-master/angebotssucher` anlegen (öffentlich, MIT), README, CLAUDE.md, Projektstruktur, Docker, CI, semantic-release, Login + Einrichtungsassistent, Layout mit Dark/Light/Auto, PWA (Manifest, Icon), Changelog-Seite, Seite „Verwendete Bibliotheken“, Healthcheck |
| **1 – Stammdaten**            | Firmen, Kontakte, Gewerke, Bewertung/Favorit, Projekte, Firmen dem Projekt zuordnen, Notizen (Projekt, Firma, Firma im Projekt), Status (anpassbar), Aufgaben je Projekt                                                                                                     |
| **2 – Vorlagen & Versand**    | Mailkonto-Einstellungen + Test, Vorlagen mit HTML-Editor, Platzhalter, Signatur, Anhänge, Vorschau je Firma, Versand-Warteschlange mit Versandpause, Testversand an mich, IMAP-APPEND in „Gesendet“, Entwürfe, Textbausteine, Verbindungsstatus & Fehlerprotokoll            |
| **3 – Empfang & Verlauf**     | IMAP-Abruf, Erkennung (Adresse/Domain/Header), Eingang zum Zuordnen, Mailverlauf, PDF-Vorschau, Antworten aus der App, Notizen an Mails, „Als Angebot markieren“, Abwesenheitsnotizen und unzustellbare Mails erkennen, „Rückfrage offen“                                    |
| **4 – Angebote & Dashboards** | Angebotsdaten inkl. weiterer Kriterien, Budget, Preisvergleich, Termine, Projekt-Dashboard, Startseite, Erinnerungen/Nachfassen, Pushover, Kalender-Feed (ICS), globale Suche                                                                                                |
| **5 – API & MCP**             | REST-API mit Tokens + OpenAPI, MCP-Server mit den erlaubten Tools, Einrichtungsanleitung, Scriptable-Widget                                                                                                                                                                  |
| **6 – Feinschliff**           | Backup/Restore, Speicherplatz-Anzeige, Mobilansicht prüfen, Barrierefreiheit grob prüfen, Doku vervollständigen → Release **1.0.0**                                                                                                                                          |

---

## 8. Anweisungen an den Entwicklungs-Agenten (Claude Code)

1. **Selbständig arbeiten.** Keine Rückfragen für normale Entscheidungen. Entscheidungen kurz in `docs/ENTSCHEIDUNGEN.md` festhalten (Datum, Entscheidung, Begründung).
2. **Repo anlegen** über die bereits angemeldete GitHub CLI (`gh`) auf dem code-server (vorher `gh auth status` prüfen): `rde-master/angebotssucher`, öffentlich, MIT-Lizenz (Copyright-Inhaber: **rde-Master**), Beschreibung „Selbst gehostete App, um Angebote von Firmen per E-Mail einzuholen und zu vergleichen“.
3. **Direkt auf `main` arbeiten**, in kleinen, sinnvollen Commits nach Conventional Commits. Releases laufen automatisch.
4. **Vor jedem Push:** Lint, Typecheck und Tests müssen grün sein. Rote CI wird sofort behoben.
5. **CLAUDE.md** im Repo anlegen und aktuell halten: Projektüberblick, Befehle (dev, test, build), Architektur, Konventionen, Verweis auf diese Plan-Datei (als `docs/PLAN.md` ins Repo übernehmen).
6. **Keine Geheimnisse committen.** `.env` in `.gitignore`, nur `.env.example`.
7. **Keine echten Mails an Firmen** in Tests oder bei der Entwicklung. Für Mail-Tests nur den Test-Mailserver im Compose nutzen.
8. **Datenschutz/Sicherheit:** HTML-Mails immer bereinigen, Uploads auf Typ und Größe prüfen, Pfade nicht aus Nutzereingaben bauen, Tokens nur gehasht speichern.
9. **Fortschritt** in `docs/FORTSCHRITT.md` pflegen: Phase, erledigt, offen, bekannte Probleme.
10. Nach Abschluss jeder Phase: Release prüfen (Image in GHCR vorhanden, App startet mit Beispiel-Compose).
11. Nach dem ersten Image-Push das GHCR-Paket auf **öffentlich** stellen und mit dem Repo verknüpfen, damit Dockhand ohne Login ziehen kann.
12. Da Dockhand `latest` automatisch einspielt: Datenbank-Migrationen müssen beim Start sicher und rückwärtsverträglich laufen. Vor jeder Migration legt die App automatisch eine DB-Sicherung im Volume an (die letzten 5 bleiben erhalten).

---

## 9. Definition of Done (1.0.0)

- [ ] App startet per `docker compose up` mit nur `APP_SECRET`
- [ ] Firma anlegen → Projekt → Vorlage → Versand an 3 Firmen funktioniert gegen den Test-Mailserver
- [ ] Antworten werden per Adresse/Domain erkannt, unbekannte Antworten auf App-Mails landen im Eingang
- [ ] Private Mails erscheinen nicht in der App, vorhandene Mails im Postfach bleiben unverändert (nur gesendete App-Mails werden in „Gesendet“ abgelegt)
- [ ] MCP lässt sich mit dem kopierten Konfigurationsblock in Claude Desktop auf dem Mac einbinden
- [ ] Abwesenheitsnotiz ändert keinen Status, unzustellbare Mail markiert die Firma als „Unzustellbar“
- [ ] Budgetvergleich, weitere Kriterien, Termine, ICS-Feed und globale Suche funktionieren
- [ ] Entwürfe, Textbausteine, „Rückfrage offen“ (löst sich beim Antworten) und Aufgaben je Projekt funktionieren
- [ ] App lässt sich als PWA auf dem iPhone installieren, das Scriptable-Widget zeigt korrekte Zahlen
- [ ] Preisvergleich und Projekt-Dashboard zeigen korrekte Werte
- [ ] Pushover-Benachrichtigung bei neuer Antwort
- [ ] Testversand kommt mit „[TEST]“ an, ohne Status oder Verlauf zu ändern; Versandpause zwischen den Mails greift
- [ ] Verbindungsstatus zeigt Fehler (z. B. falsches IMAP-Passwort) an, Fehler stehen im Protokoll, Speicherplatz wird je Projekt angezeigt
- [ ] MCP: KI kann Firmen anlegen, Vorlagen erstellen und den Projektstand lesen, aber nicht versenden
- [ ] Backup-ZIP lässt sich wiederherstellen
- [ ] Changelog in der App sichtbar, Version im Footer
- [ ] Seite „Verwendete Bibliotheken“ zeigt alle Bibliotheken mit Versionsnummer, automatisch beim Build erzeugt
- [ ] README mit Installation, Konfiguration, Reverse Proxy, MCP-Einrichtung, Backup
