CREATE TABLE `benutzer` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`benutzername` text NOT NULL,
	`passwort_hash` text NOT NULL,
	`fehlversuche` integer DEFAULT 0 NOT NULL,
	`gesperrt_bis` text,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `benutzer_benutzername_unique` ON `benutzer` (`benutzername`);--> statement-breakpoint
CREATE TABLE `sitzung` (
	`id` text PRIMARY KEY NOT NULL,
	`benutzer_id` integer NOT NULL,
	`laeuft_ab_am` text NOT NULL,
	`erstellt_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
	FOREIGN KEY (`benutzer_id`) REFERENCES `benutzer`(`id`) ON UPDATE no action ON DELETE cascade
);
