/** Platzhalter für Vorlagen (Client und Server). */
export const PLATZHALTER = [
	{
		name: 'anrede',
		beschreibung: 'Briefanrede, z. B. „Sehr geehrter Herr Müller“',
		beispiel: 'Sehr geehrter Herr Müller'
	},
	{ name: 'firma', beschreibung: 'Name der Firma', beispiel: 'Dachdeckerei Muster GmbH' },
	{
		name: 'ansprechpartner',
		beschreibung: 'Name des Ansprechpartners',
		beispiel: 'Herr Max Müller'
	},
	{ name: 'projekt', beschreibung: 'Projekttitel', beispiel: 'Dachsanierung 2027' },
	{
		name: 'projekt_adresse',
		beschreibung: 'Adresse/Objekt des Projekts',
		beispiel: 'Musterweg 1, 12345 Musterstadt'
	},
	{
		name: 'projekt_beschreibung',
		beschreibung: 'Beschreibung des Projekts',
		beispiel: 'Neueindeckung des Steildachs …'
	},
	{ name: 'gewerk', beschreibung: 'Gewerk, für das angefragt wird', beispiel: 'Dach' },
	{ name: 'frist', beschreibung: 'Antwortfrist des Projekts', beispiel: '31.01.2027' },
	{
		name: 'mein_name',
		beschreibung: 'Eigener Name (Einstellungen → Absender)',
		beispiel: 'Erika Mustermann'
	},
	{
		name: 'meine_adresse',
		beschreibung: 'Eigene Anschrift',
		beispiel: 'Musterweg 1, 12345 Musterstadt'
	},
	{ name: 'mein_telefon', beschreibung: 'Eigene Telefonnummer', beispiel: '0123 456789' },
	{ name: 'datum', beschreibung: 'Heutiges Datum', beispiel: '10.12.2026' }
] as const;

export type PlatzhalterName = (typeof PLATZHALTER)[number]['name'];
export type PlatzhalterWerte = Record<PlatzhalterName, string>;

const MUSTER = /\{\{\s*([a-zA-Z0-9_äöüÄÖÜß-]+)\s*\}\}/g;

/** Alle im Text verwendeten Platzhalter. */
export function verwendetePlatzhalter(text: string): string[] {
	return [...new Set([...text.matchAll(MUSTER)].map((m) => m[1]))];
}

/** Unbekannte Platzhalter (Tippfehler) im Text. */
export function unbekanntePlatzhalter(text: string): string[] {
	const bekannt = new Set<string>(PLATZHALTER.map((p) => p.name));
	return verwendetePlatzhalter(text).filter((n) => !bekannt.has(n));
}

export function beispielWerte(): PlatzhalterWerte {
	return Object.fromEntries(PLATZHALTER.map((p) => [p.name, p.beispiel])) as PlatzhalterWerte;
}

export function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/** Ersetzt Platzhalter in Text (z. B. Betreff). Unbekannte bleiben stehen. */
export function ersetzeText(text: string, werte: Partial<PlatzhalterWerte>): string {
	return text.replace(MUSTER, (ganz, name: string) =>
		name in werte ? (werte[name as PlatzhalterName] ?? '') : ganz
	);
}

/** Ersetzt Platzhalter in HTML; Werte werden maskiert, Zeilenumbrüche zu <br>. */
export function ersetzeHtml(html: string, werte: Partial<PlatzhalterWerte>): string {
	return html.replace(MUSTER, (ganz, name: string) =>
		name in werte
			? escapeHtml(werte[name as PlatzhalterName] ?? '').replace(/\r?\n/g, '<br>')
			: ganz
	);
}
