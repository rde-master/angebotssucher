import { datum } from '#lib/format.js';
import { kontaktName } from '#lib/kontakt.js';
import type { PlatzhalterWerte } from '#lib/platzhalter.js';
import { getEinstellung } from '../services/einstellungen';
import { anredeFuer, kontakteDerFirma, type Kontakt } from '../services/firmen';
import { projektFirmaHolen, projektHolen } from '../services/projekte';

/** Platzhalterwerte für eine Firma im Projekt (optional mit bestimmtem Kontakt). */
export function platzhalterWerte(
	projektFirmaId: number,
	kontaktId?: number | null
): PlatzhalterWerte {
	const pf = projektFirmaHolen(projektFirmaId);
	if (!pf) throw new Error('Firma im Projekt nicht gefunden.');
	const projekt = projektHolen(pf.projektId)!;
	const kontakte = kontakteDerFirma(pf.firmaId);
	const kontakt: Kontakt | null =
		(kontaktId && kontakte.find((k) => k.id === kontaktId)) || kontakte[0] || null;
	const absender = getEinstellung('absender');
	return {
		anrede: anredeFuer(kontakt),
		firma: pf.firmaName,
		ansprechpartner: kontakt ? kontaktName(kontakt, true) : '',
		projekt: projekt.titel,
		projekt_adresse: projekt.adresse ?? '',
		projekt_beschreibung: projekt.beschreibung ?? '',
		gewerk: pf.gewerkName ?? '',
		frist: projekt.antwortfrist ? datum(projekt.antwortfrist) : '',
		mein_name: absender.name,
		meine_adresse: absender.anschrift,
		mein_telefon: absender.telefon,
		datum: datum(new Date())
	};
}

/** Werte für Vorschau und Testversand ohne echte Firma. */
export function eigeneWerte(beispiel: PlatzhalterWerte): PlatzhalterWerte {
	const absender = getEinstellung('absender');
	return {
		...beispiel,
		mein_name: absender.name || beispiel.mein_name,
		meine_adresse: absender.anschrift || beispiel.meine_adresse,
		mein_telefon: absender.telefon || beispiel.mein_telefon,
		datum: datum(new Date())
	};
}
