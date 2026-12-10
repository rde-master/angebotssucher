import { fail } from '@sveltejs/kit';
import { z } from 'zod';

/** FormData → Objekt. Mehrfach vorkommende Felder werden zu Arrays, Dateien ignoriert. */
export function formObject(fd: FormData): Record<string, string | string[]> {
	const out: Record<string, string | string[]> = {};
	for (const key of new Set(fd.keys())) {
		const values = fd.getAll(key).filter((v): v is string => typeof v === 'string');
		if (key.endsWith('[]')) out[key.slice(0, -2)] = values;
		else if (values.length > 0) out[key] = values[values.length - 1];
	}
	return out;
}

export type FormFehler = Record<string, string>;

export function fehlerAusZod(error: z.ZodError): FormFehler {
	const fehler: FormFehler = {};
	for (const issue of error.issues) {
		const key = issue.path.join('.') || '_';
		fehler[key] ??= issue.message;
	}
	return fehler;
}

/** Liest und prüft ein Formular. Bei Fehlern direkt ein `fail(400)` zurückgeben. */
export async function leseFormular<T extends z.ZodType>(request: Request, schema: T) {
	const fd = await request.formData();
	const werte = formObject(fd);
	const result = schema.safeParse(werte);
	if (!result.success) {
		return {
			ok: false as const,
			fd,
			antwort: fail(400, { werte, fehler: fehlerAusZod(result.error) })
		};
	}
	return { ok: true as const, fd, daten: result.data, werte };
}

// Häufige Feldtypen (Formulare liefern immer Strings)
export const f = {
	text: (max = 500) => z.string().trim().max(max, `Höchstens ${max} Zeichen`),
	pflicht: (label: string, max = 500) =>
		z.string().trim().min(1, `${label} ist erforderlich`).max(max, `Höchstens ${max} Zeichen`),
	optionalText: (max = 5000) =>
		z
			.string()
			.trim()
			.max(max, `Höchstens ${max} Zeichen`)
			.optional()
			.transform((v) => (v ? v : null)),
	email: () =>
		z
			.string()
			.trim()
			.toLowerCase()
			.optional()
			.transform((v) => (v ? v : null))
			.refine((v) => v === null || z.email().safeParse(v).success, 'Keine gültige E-Mail-Adresse'),
	checkbox: () =>
		z
			.string()
			.optional()
			.transform((v) => v === 'on' || v === 'true' || v === '1'),
	int: (min: number, max: number) => z.coerce.number().int('Ganze Zahl erwartet').min(min).max(max),
	optionalInt: () =>
		z
			.string()
			.trim()
			.optional()
			.transform((v, ctx) => {
				if (!v) return null;
				const n = Number(v);
				if (!Number.isInteger(n)) {
					ctx.addIssue({ code: 'custom', message: 'Ganze Zahl erwartet' });
					return z.NEVER;
				}
				return n;
			}),
	/** Geldbetrag in Euro (deutsches oder englisches Format) → Cent */
	optionalBetrag: () =>
		z
			.string()
			.trim()
			.optional()
			.transform((v, ctx) => {
				if (!v) return null;
				const cent = parseBetrag(v);
				if (cent === null) {
					ctx.addIssue({ code: 'custom', message: 'Kein gültiger Betrag' });
					return z.NEVER;
				}
				return cent;
			}),
	optionalDatum: () =>
		z
			.string()
			.trim()
			.optional()
			.transform((v) => (v ? v : null))
			.refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Ungültiges Datum'),
	optionalDatumZeit: () =>
		z
			.string()
			.trim()
			.optional()
			.transform((v) => (v ? v : null))
			.refine(
				(v) => v === null || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v),
				'Ungültige Zeitangabe'
			),
	idListe: () =>
		z
			.union([z.string(), z.array(z.string())])
			.optional()
			.transform((v) =>
				(Array.isArray(v) ? v : v ? [v] : [])
					.map((x) => Number(x))
					.filter((n) => Number.isInteger(n) && n > 0)
			)
};

/** "1.234,56" / "1234.56" / "1234" → Cent. */
export function parseBetrag(value: string): number | null {
	let s = value.replace(/[€\s]/g, '');
	if (!s) return null;
	if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
	else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
	else s = s.replace(/,/g, '');
	const n = Number(s);
	if (!Number.isFinite(n)) return null;
	return Math.round(n * 100);
}

/** Liest ein einzelnes Textfeld aus FormData (Dateien → leerer String). */
export function feld(fd: FormData, name: string): string {
	const v = fd.get(name);
	return typeof v === 'string' ? v : '';
}
