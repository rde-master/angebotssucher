CREATE TABLE `angebot` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projekt_firma_id` integer NOT NULL,
	`bezeichnung` text DEFAULT '' NOT NULL,
	`brutto_cent` integer NOT NULL,
	`netto_cent` integer,
	`mwst_cent` integer,
	`gueltig_bis` text,
	`datum` text,
	`aktuell` integer DEFAULT false NOT NULL,
	`kriterien` text DEFAULT '{}' NOT NULL,
	`mail_id` integer,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	`aktualisiert_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_firma_id`) REFERENCES `projekt_firma`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`mail_id`) REFERENCES `mail`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `angebot_pf_idx` ON `angebot` (`projekt_firma_id`);--> statement-breakpoint
CREATE TABLE `angebot_datei` (
	`angebot_id` integer NOT NULL,
	`datei_id` text NOT NULL,
	PRIMARY KEY(`angebot_id`, `datei_id`),
	FOREIGN KEY (`angebot_id`) REFERENCES `angebot`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`datei_id`) REFERENCES `datei`(`id`) ON UPDATE no action ON DELETE cascade
);
