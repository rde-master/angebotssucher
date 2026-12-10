import { z } from 'zod';
import { f } from './form';

export const firmaSchema = z.object({
	name: f.pflicht('Der Firmenname', 200),
	anschrift: f.optionalText(1000),
	website: f.optionalText(300),
	telefon: f.optionalText(100),
	domains: z
		.string()
		.optional()
		.transform((v) =>
			(v ?? '')
				.split(/[,;\s]+/)
				.map((d) => d.trim())
				.filter(Boolean)
		),
	bewertung: f.optionalInt().refine((v) => v === null || (v >= 1 && v <= 5), 'Bewertung 1–5'),
	favorit: f.checkbox(),
	gewerkIds: f.idListe(),
	bestaetigt: f.checkbox()
});

export const kontaktSchema = z.object({
	id: f.optionalInt(),
	anrede: z.enum(['herr', 'frau', 'keine']).default('keine'),
	titel: f.optionalText(50),
	vorname: f.optionalText(100),
	nachname: f.optionalText(100),
	rolle: f.optionalText(100),
	email: f.email(),
	telefon: f.optionalText(100),
	hauptkontakt: f.checkbox()
});

export const projektSchema = z.object({
	titel: f.pflicht('Der Titel', 200),
	beschreibung: f.optionalText(10000),
	adresse: f.optionalText(1000),
	antwortfrist: f.optionalDatum(),
	budget: f.optionalBetrag()
});

export const angebotSchema = z.object({
	bezeichnung: f.text(200),
	brutto: f
		.optionalBetrag()
		.refine((v) => v !== null, 'Betrag brutto ist erforderlich')
		.transform((v) => v ?? 0),
	netto: f.optionalBetrag(),
	mwst: f.optionalBetrag(),
	gueltigBis: f.optionalDatum(),
	datum: f.optionalDatum(),
	statusSetzen: f.checkbox()
});

export const terminSchema = z.object({
	art: z.enum(['besichtigung', 'telefonat', 'vor_ort', 'sonstiges']),
	beginn: f
		.optionalDatumZeit()
		.refine((v) => v !== null, 'Datum und Uhrzeit sind erforderlich')
		.transform((v) => (v ?? '').slice(0, 16)),
	dauerMinuten: f.optionalInt(),
	ort: f.optionalText(300),
	notiz: f.optionalText(2000)
});
