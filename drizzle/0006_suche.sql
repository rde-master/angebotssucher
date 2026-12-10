-- Volltextsuche (FTS5) über Firmen, Kontakte, Projekte, Mails, Notizen und Dateien.
-- Der Index wird per Trigger gepflegt; `typ`/`ref` verweisen auf die Quelle.
CREATE VIRTUAL TABLE `suche` USING fts5(
	typ UNINDEXED,
	ref UNINDEXED,
	titel,
	inhalt,
	tokenize = 'unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER `suche_firma_ai` AFTER INSERT ON `firma` BEGIN
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'firma', new.id, new.name, coalesce(new.anschrift, '') || ' ' || coalesce(new.website, '') || ' ' || coalesce(new.telefon, '');
END;
--> statement-breakpoint
CREATE TRIGGER `suche_firma_au` AFTER UPDATE ON `firma` BEGIN
	DELETE FROM suche WHERE typ = 'firma' AND ref = old.id;
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'firma', new.id, new.name, coalesce(new.anschrift, '') || ' ' || coalesce(new.website, '') || ' ' || coalesce(new.telefon, '');
END;
--> statement-breakpoint
CREATE TRIGGER `suche_firma_ad` AFTER DELETE ON `firma` BEGIN
	DELETE FROM suche WHERE typ = 'firma' AND ref = old.id;
END;
--> statement-breakpoint
INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'firma', t.id, t.name, coalesce(t.anschrift, '') || ' ' || coalesce(t.website, '') || ' ' || coalesce(t.telefon, '') FROM `firma` t;
--> statement-breakpoint
CREATE TRIGGER `suche_kontakt_ai` AFTER INSERT ON `kontakt` BEGIN
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'kontakt', new.id, trim(coalesce(new.titel, '') || ' ' || coalesce(new.vorname, '') || ' ' || coalesce(new.nachname, '')), coalesce(new.email, '') || ' ' || coalesce(new.telefon, '') || ' ' || coalesce(new.rolle, '');
END;
--> statement-breakpoint
CREATE TRIGGER `suche_kontakt_au` AFTER UPDATE ON `kontakt` BEGIN
	DELETE FROM suche WHERE typ = 'kontakt' AND ref = old.id;
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'kontakt', new.id, trim(coalesce(new.titel, '') || ' ' || coalesce(new.vorname, '') || ' ' || coalesce(new.nachname, '')), coalesce(new.email, '') || ' ' || coalesce(new.telefon, '') || ' ' || coalesce(new.rolle, '');
END;
--> statement-breakpoint
CREATE TRIGGER `suche_kontakt_ad` AFTER DELETE ON `kontakt` BEGIN
	DELETE FROM suche WHERE typ = 'kontakt' AND ref = old.id;
END;
--> statement-breakpoint
INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'kontakt', t.id, trim(coalesce(t.titel, '') || ' ' || coalesce(t.vorname, '') || ' ' || coalesce(t.nachname, '')), coalesce(t.email, '') || ' ' || coalesce(t.telefon, '') || ' ' || coalesce(t.rolle, '') FROM `kontakt` t;
--> statement-breakpoint
CREATE TRIGGER `suche_projekt_ai` AFTER INSERT ON `projekt` BEGIN
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'projekt', new.id, new.titel, coalesce(new.beschreibung, '') || ' ' || coalesce(new.adresse, '');
END;
--> statement-breakpoint
CREATE TRIGGER `suche_projekt_au` AFTER UPDATE ON `projekt` BEGIN
	DELETE FROM suche WHERE typ = 'projekt' AND ref = old.id;
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'projekt', new.id, new.titel, coalesce(new.beschreibung, '') || ' ' || coalesce(new.adresse, '');
END;
--> statement-breakpoint
CREATE TRIGGER `suche_projekt_ad` AFTER DELETE ON `projekt` BEGIN
	DELETE FROM suche WHERE typ = 'projekt' AND ref = old.id;
END;
--> statement-breakpoint
INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'projekt', t.id, t.titel, coalesce(t.beschreibung, '') || ' ' || coalesce(t.adresse, '') FROM `projekt` t;
--> statement-breakpoint
CREATE TRIGGER `suche_mail_ai` AFTER INSERT ON `mail` BEGIN
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'mail', new.id, new.betreff, coalesce(new.von_name, '') || ' ' || new.von || ' ' || coalesce(new.text, '') WHERE coalesce(new.zuordnung, '') != 'ignoriert';
END;
--> statement-breakpoint
CREATE TRIGGER `suche_mail_au` AFTER UPDATE ON `mail` BEGIN
	DELETE FROM suche WHERE typ = 'mail' AND ref = old.id;
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'mail', new.id, new.betreff, coalesce(new.von_name, '') || ' ' || new.von || ' ' || coalesce(new.text, '') WHERE coalesce(new.zuordnung, '') != 'ignoriert';
END;
--> statement-breakpoint
CREATE TRIGGER `suche_mail_ad` AFTER DELETE ON `mail` BEGIN
	DELETE FROM suche WHERE typ = 'mail' AND ref = old.id;
END;
--> statement-breakpoint
INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'mail', t.id, t.betreff, coalesce(t.von_name, '') || ' ' || t.von || ' ' || coalesce(t.text, '') FROM `mail` t WHERE coalesce(t.zuordnung, '') != 'ignoriert';
--> statement-breakpoint
CREATE TRIGGER `suche_notiz_ai` AFTER INSERT ON `notiz` BEGIN
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'notiz', new.id, '', new.text;
END;
--> statement-breakpoint
CREATE TRIGGER `suche_notiz_au` AFTER UPDATE ON `notiz` BEGIN
	DELETE FROM suche WHERE typ = 'notiz' AND ref = old.id;
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'notiz', new.id, '', new.text;
END;
--> statement-breakpoint
CREATE TRIGGER `suche_notiz_ad` AFTER DELETE ON `notiz` BEGIN
	DELETE FROM suche WHERE typ = 'notiz' AND ref = old.id;
END;
--> statement-breakpoint
INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'notiz', t.id, '', t.text FROM `notiz` t;
--> statement-breakpoint
CREATE TRIGGER `suche_datei_ai` AFTER INSERT ON `datei` BEGIN
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'datei', new.id, new.name, coalesce(new.textinhalt, '') WHERE new.mime != 'message/rfc822';
END;
--> statement-breakpoint
CREATE TRIGGER `suche_datei_au` AFTER UPDATE ON `datei` BEGIN
	DELETE FROM suche WHERE typ = 'datei' AND ref = old.id;
	INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'datei', new.id, new.name, coalesce(new.textinhalt, '') WHERE new.mime != 'message/rfc822';
END;
--> statement-breakpoint
CREATE TRIGGER `suche_datei_ad` AFTER DELETE ON `datei` BEGIN
	DELETE FROM suche WHERE typ = 'datei' AND ref = old.id;
END;
--> statement-breakpoint
INSERT INTO suche (typ, ref, titel, inhalt) SELECT 'datei', t.id, t.name, coalesce(t.textinhalt, '') FROM `datei` t WHERE t.mime != 'message/rfc822';
