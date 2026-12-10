CREATE TABLE `termin` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`projekt_firma_id` integer NOT NULL,
	`art` text DEFAULT 'sonstiges' NOT NULL,
	`beginn` text NOT NULL,
	`dauer_minuten` integer,
	`ort` text,
	`notiz` text,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`projekt_firma_id`) REFERENCES `projekt_firma`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `termin_pf_idx` ON `termin` (`projekt_firma_id`);--> statement-breakpoint
CREATE INDEX `termin_beginn_idx` ON `termin` (`beginn`);