import { and, eq, isNull } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { datei } from '../db/schema';
import { log } from '../log';
import { dateiLesen, dateiTextSetzen } from './dateien';

const MAX_SEITEN = 50;
const MAX_ZEICHEN = 200_000;

/** Extrahiert den Text eines PDFs (für die Volltextsuche). Gibt '' zurück, wenn nichts lesbar ist. */
export async function pdfText(daten: Buffer): Promise<string> {
	const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
	const auftrag = getDocument({ data: new Uint8Array(daten), verbosity: 0 });
	try {
		const doc = await auftrag.promise;
		const teile: string[] = [];
		let laenge = 0;
		for (let n = 1; n <= Math.min(doc.numPages, MAX_SEITEN) && laenge < MAX_ZEICHEN; n++) {
			const seite = await doc.getPage(n);
			const inhalt = await seite.getTextContent();
			const text = inhalt.items
				.map((i) => ('str' in i ? i.str : ''))
				.join(' ')
				.replace(/\s+/g, ' ')
				.trim();
			teile.push(text);
			laenge += text.length;
		}
		return teile.join('\n').slice(0, MAX_ZEICHEN);
	} finally {
		await auftrag.destroy();
	}
}

/** Verarbeitet PDFs ohne extrahierten Text (Hintergrundjob, in kleinen Portionen). */
export async function texteExtrahieren(anzahl = 10) {
	const offen = getDb()
		.select({ id: datei.id, name: datei.name })
		.from(datei)
		.where(and(eq(datei.mime, 'application/pdf'), isNull(datei.textinhalt)))
		.limit(anzahl)
		.all();
	for (const d of offen) {
		try {
			dateiTextSetzen(d.id, await pdfText(dateiLesen(d.id)));
		} catch (error) {
			// Nicht lesbar: leer markieren, damit es nicht ständig erneut versucht wird
			dateiTextSetzen(d.id, '');
			log.warn('suche', `Text aus „${d.name}“ nicht lesbar`, (error as Error).message);
		}
	}
}
