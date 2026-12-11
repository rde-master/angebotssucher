import { z } from 'zod';
import { ROUTEN } from './rest';

function schema(s: z.ZodType) {
	const j = z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
	delete j.$schema;
	return j;
}

const FEHLER = {
	description: 'Fehler',
	content: {
		'application/json': {
			schema: {
				type: 'object',
				properties: {
					fehler: { type: 'string' },
					details: {
						type: 'array',
						items: {
							type: 'object',
							properties: { feld: { type: ['string', 'null'] }, meldung: { type: 'string' } }
						}
					}
				},
				required: ['fehler']
			}
		}
	}
};

/** OpenAPI-3.1-Beschreibung aus der Routentabelle. */
export function openApiDokument(basisUrl: string, version: string) {
	const paths: Record<string, Record<string, unknown>> = {};
	for (const r of ROUTEN) {
		const pfadParameter = [...r.pfad.matchAll(/\{(\w+)\}/g)].map((m) => ({
			name: m[1],
			in: 'path',
			required: true,
			schema: { type: 'integer', minimum: 1 }
		}));
		const queryParameter = r.query
			? Object.entries(r.query.shape).map(([name, feld]) => {
					const s = schema(feld as z.ZodType);
					return {
						name,
						in: 'query',
						required: !(feld as z.ZodType).safeParse(undefined).success,
						...(typeof s.description === 'string' && { description: s.description }),
						schema: s
					};
				})
			: [];
		const op: Record<string, unknown> = {
			tags: [r.tag],
			summary: r.zusammenfassung,
			...(r.beschreibung && { description: r.beschreibung }),
			operationId: `${r.methode.toLowerCase()}${r.pfad.replace(/[{}]/g, '').replace(/[/-](\w)/g, (_, c: string) => c.toUpperCase())}`,
			parameters: [...pfadParameter, ...queryParameter],
			responses: {
				[r.methode === 'POST' ? '201' : '200']: {
					description: 'Erfolg',
					content: { 'application/json': { schema: { type: 'object' } } }
				},
				...(r.methode === 'POST' && r.pfad === '/firmen'
					? { '409': { description: 'Mögliche Duplikate gefunden, nichts angelegt' } }
					: {}),
				'400': FEHLER,
				'401': FEHLER,
				'404': FEHLER
			},
			...(r.typen.length === 0 ? { security: [] } : {})
		};
		if (r.body) {
			op.requestBody = {
				required: true,
				content: { 'application/json': { schema: schema(r.body) } }
			};
		}
		(paths[r.pfad] ??= {})[r.methode.toLowerCase()] = op;
	}
	return {
		openapi: '3.1.0',
		info: {
			title: 'Angebotssucher API',
			version,
			description:
				'Lesender Zugriff auf Projekte, Firmen, Angebote, Mails, Termine und Erinnerungen; Firmen, Kontakte und Vorlagen lassen sich anlegen und ändern. Mails versenden, Status/Angebote ändern und Löschen sind nicht möglich. Authentifizierung per API-Token (Einstellungen → API & MCP).'
		},
		servers: [{ url: `${basisUrl}/api/v1` }],
		security: [{ bearer: [] }],
		components: {
			securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } }
		},
		paths
	};
}
