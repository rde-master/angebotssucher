/** Formatierungen für die Oberfläche (deutsch). */

const euroFmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const euroKurz = new Intl.NumberFormat('de-DE', {
	style: 'currency',
	currency: 'EUR',
	maximumFractionDigits: 0
});

export function euro(cent: number | null | undefined, kurz = false): string {
	if (cent === null || cent === undefined) return '–';
	return (kurz ? euroKurz : euroFmt).format(cent / 100);
}

/** Cent → Eingabewert "1234,56" */
export function betragEingabe(cent: number | null | undefined): string {
	if (cent === null || cent === undefined) return '';
	return (cent / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, useGrouping: false });
}

export function prozent(wert: number, stellen = 1): string {
	return `${wert.toLocaleString('de-DE', { maximumFractionDigits: stellen, minimumFractionDigits: 0 })} %`;
}

function alsDatum(wert: string | Date): Date {
	if (wert instanceof Date) return wert;
	// Reines Datum als lokale Zeit interpretieren
	if (/^\d{4}-\d{2}-\d{2}$/.test(wert)) return new Date(`${wert}T00:00:00`);
	return new Date(wert);
}

export function datum(wert: string | Date | null | undefined): string {
	if (!wert) return '–';
	return alsDatum(wert).toLocaleDateString('de-DE', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric'
	});
}

export function datumZeit(wert: string | Date | null | undefined): string {
	if (!wert) return '–';
	return alsDatum(wert).toLocaleString('de-DE', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

export function zeit(wert: string | Date | null | undefined): string {
	if (!wert) return '';
	return alsDatum(wert).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

/** "vor 3 Tagen", "in 2 Stunden" … */
export function relativ(wert: string | Date | null | undefined, jetzt = new Date()): string {
	if (!wert) return '';
	const d = alsDatum(wert);
	const diff = d.getTime() - jetzt.getTime();
	const rtf = new Intl.RelativeTimeFormat('de-DE', { numeric: 'auto' });
	const abs = Math.abs(diff);
	if (abs < 60_000) return 'gerade eben';
	if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), 'minute');
	if (abs < 86_400_000) return rtf.format(Math.round(diff / 3_600_000), 'hour');
	if (abs < 30 * 86_400_000) return rtf.format(Math.round(diff / 86_400_000), 'day');
	return datum(d);
}

/** Heutiges Datum als YYYY-MM-DD (lokale Zeit). */
export function heute(jetzt = new Date()): string {
	const y = jetzt.getFullYear();
	const m = String(jetzt.getMonth() + 1).padStart(2, '0');
	const d = String(jetzt.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function plusTage(isoDatum: string, tage: number): string {
	const d = alsDatum(isoDatum);
	d.setDate(d.getDate() + tage);
	return heute(d);
}

export function dateigroesse(bytes: number | null | undefined): string {
	if (bytes === null || bytes === undefined) return '–';
	if (bytes < 1024) return `${bytes} B`;
	const einheiten = ['KB', 'MB', 'GB', 'TB'];
	let wert = bytes / 1024;
	let i = 0;
	while (wert >= 1024 && i < einheiten.length - 1) {
		wert /= 1024;
		i++;
	}
	return `${wert.toLocaleString('de-DE', { maximumFractionDigits: wert < 10 ? 1 : 0 })} ${einheiten[i]}`;
}

export function sterne(bewertung: number | null | undefined): string {
	if (!bewertung) return '';
	return '★'.repeat(bewertung) + '☆'.repeat(5 - bewertung);
}
