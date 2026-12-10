CREATE TABLE `aktivitaet` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projekt_id` integer,
	`firma_id` integer,
	`projekt_firma_id` integer,
	`typ` text NOT NULL,
	`text` text NOT NULL,
	`quelle` text DEFAULT 'ui' NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`firma_id`) REFERENCES `firma`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`projekt_firma_id`) REFERENCES `projekt_firma`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `aktivitaet_projekt_idx` ON `aktivitaet` (`projekt_id`,`erstellt_am`);--> statement-breakpoint
CREATE INDEX `aktivitaet_zeit_idx` ON `aktivitaet` (`erstellt_am`);--> statement-breakpoint
CREATE TABLE `aufgabe` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projekt_id` integer NOT NULL,
	`text` text NOT NULL,
	`faellig_am` text,
	`erledigt` integer DEFAULT false NOT NULL,
	`erledigt_am` text,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `aufgabe_projekt_idx` ON `aufgabe` (`projekt_id`);--> statement-breakpoint
CREATE TABLE `datei` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`mime` text NOT NULL,
	`groesse` integer NOT NULL,
	`sha256` text NOT NULL,
	`textinhalt` text,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `datei_sha_idx` ON `datei` (`sha256`);--> statement-breakpoint
CREATE TABLE `firma` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`anschrift` text,
	`website` text,
	`telefon` text,
	`bewertung` integer,
	`favorit` integer DEFAULT false NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`aktualisiert_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `firma_name_idx` ON `firma` (`name`);--> statement-breakpoint
CREATE TABLE `firma_domain` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`firma_id` integer NOT NULL,
	`domain` text NOT NULL,
	FOREIGN KEY (`firma_id`) REFERENCES `firma`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `firma_domain_unique` ON `firma_domain` (`firma_id`,`domain`);--> statement-breakpoint
CREATE INDEX `firma_domain_idx` ON `firma_domain` (`domain`);--> statement-breakpoint
CREATE TABLE `firma_gewerk` (
	`firma_id` integer NOT NULL,
	`gewerk_id` integer NOT NULL,
	PRIMARY KEY(`firma_id`, `gewerk_id`),
	FOREIGN KEY (`firma_id`) REFERENCES `firma`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`gewerk_id`) REFERENCES `gewerk`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `gewerk` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`sortierung` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gewerk_name_unique` ON `gewerk` (`name`);--> statement-breakpoint
CREATE TABLE `kontakt` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`firma_id` integer NOT NULL,
	`anrede` text DEFAULT 'keine' NOT NULL,
	`titel` text,
	`vorname` text,
	`nachname` text,
	`rolle` text,
	`email` text,
	`telefon` text,
	`hauptkontakt` integer DEFAULT false NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`firma_id`) REFERENCES `firma`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `kontakt_firma_idx` ON `kontakt` (`firma_id`);--> statement-breakpoint
CREATE INDEX `kontakt_email_idx` ON `kontakt` (`email`);--> statement-breakpoint
CREATE TABLE `notiz` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projekt_id` integer,
	`firma_id` integer,
	`projekt_firma_id` integer,
	`mail_id` integer,
	`text` text NOT NULL,
	`quelle` text DEFAULT 'ui' NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`aktualisiert_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`firma_id`) REFERENCES `firma`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`projekt_firma_id`) REFERENCES `projekt_firma`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notiz_projekt_idx` ON `notiz` (`projekt_id`);--> statement-breakpoint
CREATE INDEX `notiz_firma_idx` ON `notiz` (`firma_id`);--> statement-breakpoint
CREATE INDEX `notiz_pf_idx` ON `notiz` (`projekt_firma_id`);--> statement-breakpoint
CREATE INDEX `notiz_mail_idx` ON `notiz` (`mail_id`);--> statement-breakpoint
CREATE TABLE `projekt` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`titel` text NOT NULL,
	`beschreibung` text,
	`adresse` text,
	`antwortfrist` text,
	`budget_cent` integer,
	`status` text DEFAULT 'aktiv' NOT NULL,
	`erster_versand_am` text,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`aktualisiert_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `projekt_anhang` (
	`projekt_id` integer NOT NULL,
	`datei_id` text NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	PRIMARY KEY(`projekt_id`, `datei_id`),
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`datei_id`) REFERENCES `datei`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `projekt_budget` (
	`projekt_id` integer NOT NULL,
	`gewerk_id` integer NOT NULL,
	`budget_cent` integer NOT NULL,
	PRIMARY KEY(`projekt_id`, `gewerk_id`),
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`gewerk_id`) REFERENCES `gewerk`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `projekt_firma` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projekt_id` integer NOT NULL,
	`firma_id` integer NOT NULL,
	`gewerk_id` integer,
	`status_id` integer NOT NULL,
	`erinnerung_am` text,
	`angefragt_am` text,
	`letzte_antwort_am` text,
	`rueckfrage_mail_id` integer,
	`rueckfrage_offen` integer DEFAULT false NOT NULL,
	`unzustellbar` text,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_id`) REFERENCES `projekt`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`firma_id`) REFERENCES `firma`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`gewerk_id`) REFERENCES `gewerk`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`status_id`) REFERENCES `status`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `projekt_firma_projekt_idx` ON `projekt_firma` (`projekt_id`);--> statement-breakpoint
CREATE INDEX `projekt_firma_firma_idx` ON `projekt_firma` (`firma_id`);--> statement-breakpoint
CREATE TABLE `status` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`farbe` text DEFAULT '#64748b' NOT NULL,
	`sortierung` integer DEFAULT 0 NOT NULL,
	`abgeschlossen` integer DEFAULT false NOT NULL,
	`rolle` text
);
