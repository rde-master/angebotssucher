/** Anzeige-Helfer für Kontakte (Client und Server). */
type K = {
	anrede: 'herr' | 'frau' | 'keine';
	titel: string | null;
	vorname: string | null;
	nachname: string | null;
};

export function kontaktName(k: K | null | undefined, mitAnrede = false): string {
	if (!k) return '';
	return [
		mitAnrede && k.anrede === 'herr' ? 'Herr' : mitAnrede && k.anrede === 'frau' ? 'Frau' : '',
		k.titel,
		k.vorname,
		k.nachname
	]
		.map((t) => t?.trim())
		.filter(Boolean)
		.join(' ');
}
