CREATE TABLE `entwurf` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`art` text NOT NULL,
	`projekt_id` integer,
	`projekt_firma_ids` text DEFAULT '[]' NOT NULL,
	`antwort_auf_mail_id` integer,
	`vorlage_id` integer,
	`betreff` text DEFAULT '' NOT NULL,
	`html` text DEFAULT '' NOT NULL,
	`anhang_ids` text DEFAULT '[]' NOT NULL,
	`empfaenger` text DEFAULT '{}' NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`aktualisiert_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`antwort_auf_mail_id`) REFERENCES `mail`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`vorlage_id`) REFERENCES `vorlage`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `fehlerprotokoll` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`zeit` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`stufe` text DEFAULT 'fehler' NOT NULL,
	`bereich` text NOT NULL,
	`meldung` text NOT NULL,
	`details` text
);
--> statement-breakpoint
CREATE INDEX `fehlerprotokoll_zeit_idx` ON `fehlerprotokoll` (`zeit`);--> statement-breakpoint
CREATE TABLE `mail` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`richtung` text NOT NULL,
	`projekt_id` integer,
	`projekt_firma_id` integer,
	`firma_id` integer,
	`message_id` text NOT NULL,
	`in_reply_to` text,
	`referenzen` text,
	`von` text DEFAULT '' NOT NULL,
	`von_name` text,
	`an` text DEFAULT '[]' NOT NULL,
	`cc` text DEFAULT '[]' NOT NULL,
	`betreff` text DEFAULT '' NOT NULL,
	`text` text,
	`html` text,
	`datum` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`art` text,
	`versand_status` text,
	`versand_gruppe` text,
	`versuche` integer DEFAULT 0 NOT NULL,
	`naechster_versuch_am` text,
	`fehler` text,
	`zuordnung` text,
	`automatisch` integer DEFAULT false NOT NULL,
	`rueckkehr_am` text,
	`unzustellbar` integer DEFAULT false NOT NULL,
	`imap_ordner` text,
	`imap_uid` integer,
	`roh_datei_id` text,
	`gelesen` integer DEFAULT true NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`projekt_firma_id`) REFERENCES `projekt_firma`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`firma_id`) REFERENCES `firma`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mail_message_id_idx` ON `mail` (`message_id`,`richtung`);--> statement-breakpoint
CREATE INDEX `mail_pf_idx` ON `mail` (`projekt_firma_id`,`datum`);--> statement-breakpoint
CREATE INDEX `mail_projekt_idx` ON `mail` (`projekt_id`,`datum`);--> statement-breakpoint
CREATE INDEX `mail_versand_idx` ON `mail` (`versand_status`,`naechster_versuch_am`);--> statement-breakpoint
CREATE INDEX `mail_zuordnung_idx` ON `mail` (`zuordnung`);--> statement-breakpoint
CREATE TABLE `mail_anhang` (
	`mail_id` integer NOT NULL,
	`datei_id` text NOT NULL,
	`inline` integer DEFAULT false NOT NULL,
	`content_id` text,
	PRIMARY KEY(`mail_id`, `datei_id`),
	FOREIGN KEY (`mail_id`) REFERENCES `mail`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`datei_id`) REFERENCES `datei`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `textbaustein` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`kuerzel` text,
	`html` text NOT NULL,
	`sortierung` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `vorlage` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`typ` text DEFAULT 'anfrage' NOT NULL,
	`betreff` text DEFAULT '' NOT NULL,
	`html` text DEFAULT '' NOT NULL,
	`signatur` integer DEFAULT true NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`aktualisiert_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `vorlage_anhang` (
	`vorlage_id` integer NOT NULL,
	`datei_id` text NOT NULL,
	PRIMARY KEY(`vorlage_id`, `datei_id`),
	FOREIGN KEY (`vorlage_id`) REFERENCES `vorlage`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`datei_id`) REFERENCES `datei`(`id`) ON UPDATE no action ON DELETE cascade
);
