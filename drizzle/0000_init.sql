CREATE TABLE `einstellung` (
	`schluessel` text PRIMARY KEY NOT NULL,
	`wert` text NOT NULL,
	`aktualisiert_am` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
);
