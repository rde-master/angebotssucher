import { beforeEach, describe, expect, it } from 'vitest';
import { useTestDb } from '../test/db';
import { aktivitaeten } from '../services/aktivitaet';
import { angebotAnlegen } from '../services/angebote';
import { firmaAnlegen } from '../services/firmen';
import { firmaHinzufuegen, projektAnlegen } from '../services/projekte';
import { tokenErzeugen, tokenListe, tokenPruefen, tokenWiderrufen } from '../services/tokens';
import { mcpAnfrage } from './mcp';
import { openApiDokument } from './openapi';
import { apiAnfrage, ROUTEN } from './rest';

const BASIS = 'http://app.test';

function anfrage(pfad: string, token?: string, init: RequestInit = {}) {
	const url = new URL(`${BASIS}/api/v1${pfad}`);
	const headers = new Headers(init.headers);
	if (token) headers.set('authorization', `Bearer ${token}`);
	if (init.body) headers.set('content-type', 'application/json');
	const request = new Request(url, { ...init, headers });
	return apiAnfrage(request, url, url.pathname.replace('/api/v1', ''));
}

async function json(r: Response | Promise<Response>) {
	const res = await r;
	return { status: res.status, daten: (await res.json()) as Record<string, unknown> };
}

describe('API-Tokens', () => {
	beforeEach(() => useTestDb());

	it('speichert nur den Hash, prüft Typ und Widerruf', () => {
		const { token, eintrag } = tokenErzeugen('Test', 'api');
		expect(token).toMatch(/^as_api_/);
		expect(eintrag.hinweis).toBe(token.slice(-4));
		expect(JSON.stringify(tokenListe())).not.toContain(token);
		expect(tokenPruefen(token, ['api'])?.id).toBe(eintrag.id);
		expect(tokenPruefen(token, ['mcp'])).toBeNull();
		expect(tokenPruefen(`${token}x`, ['api'])).toBeNull();
		expect(tokenListe()[0].zuletztGenutztAm).not.toBeNull();
		tokenWiderrufen(eintrag.id);
		expect(tokenPruefen(token, ['api'])).toBeNull();
	});
});

describe('REST-API', () => {
	let api: string;
	let widget: string;

	beforeEach(() => {
		useTestDb();
		api = tokenErzeugen('API', 'api').token;
		widget = tokenErzeugen('Widget', 'widget').token;
	});

	it('verlangt einen passenden Token', async () => {
		expect((await anfrage('/projekte')).status).toBe(401);
		expect((await anfrage('/projekte', widget)).status).toBe(401);
		expect((await anfrage('/projekte', api)).status).toBe(200);
		expect((await anfrage('/widget', widget)).status).toBe(200);
		expect((await anfrage('/gibtsnicht', api)).status).toBe(404);
		const r = await anfrage('/projekte', api, { method: 'DELETE' });
		expect(r.status).toBe(405);
		expect(r.headers.get('allow')).toBe('GET');
	});

	it('liefert Projektstatus und Preisvergleich', async () => {
		const p = projektAnlegen({ titel: 'Dach', budgetCent: 1_000_000 });
		const a = firmaAnlegen({ name: 'Dach A' });
		const b = firmaAnlegen({ name: 'Dach B' });
		const pfA = firmaHinzufuegen(p.id, a.id, null);
		firmaHinzufuegen(p.id, b.id, null);
		angebotAnlegen(pfA, { bezeichnung: 'Angebot', bruttoCent: 900_000 });

		const status = await json(anfrage(`/projekte/${p.id}`, api));
		expect(status.status).toBe(200);
		const firmen = status.daten.firmen as { firma: string; aktuellesAngebot: unknown }[];
		expect(firmen.map((f) => f.firma).sort()).toEqual(['Dach A', 'Dach B']);

		const v = await json(anfrage(`/projekte/${p.id}/vergleich`, api));
		const gruppe = (
			v.daten.gruppen as { angebote: Record<string, unknown>[]; ohneAngebot: string[] }[]
		)[0];
		expect(gruppe.angebote[0].firma).toBe('Dach A');
		expect(gruppe.angebote[0].guenstigstes).toBe(true);
		expect(gruppe.ohneAngebot).toEqual(['Dach B']);

		expect((await anfrage('/projekte/999', api)).status).toBe(404);
	});

	it('legt Firmen mit Duplikatprüfung an und protokolliert „über API“', async () => {
		const neu = await json(
			anfrage('/firmen', api, {
				method: 'POST',
				body: JSON.stringify({ name: 'Fensterbau Klar GmbH', domains: ['fenster-klar.de'] })
			})
		);
		expect(neu.status).toBe(201);
		const id = (neu.daten.firma as { id: number }).id;

		const doppelt = await json(
			anfrage('/firmen', api, {
				method: 'POST',
				body: JSON.stringify({ name: 'Fensterbau Klar' })
			})
		);
		expect(doppelt.status).toBe(409);
		expect((doppelt.daten.duplikate as { id: number }[])[0].id).toBe(id);

		const kontakt = await json(
			anfrage(`/firmen/${id}/kontakte`, api, {
				method: 'POST',
				body: JSON.stringify({ anrede: 'frau', nachname: 'Klar', email: 'klar@fenster-klar.de' })
			})
		);
		expect(kontakt.status).toBe(201);

		const ungueltig = await json(
			anfrage('/firmen', api, { method: 'POST', body: JSON.stringify({ name: '' }) })
		);
		expect(ungueltig.status).toBe(400);
		expect(ungueltig.daten.details).toBeDefined();

		const gewerk = await json(
			anfrage(`/firmen/${id}`, api, {
				method: 'PATCH',
				body: JSON.stringify({ gewerke: ['Gibtsnicht'] })
			})
		);
		expect(gewerk.status).toBe(400);
		expect(gewerk.daten.fehler).toContain('Unbekannte Gewerke');

		expect(aktivitaeten({}, 10).some((e) => e.quelle === 'api')).toBe(true);
	});

	it('warnt bei unbekannten Platzhaltern in Vorlagen', async () => {
		const r = await json(
			anfrage('/vorlagen', api, {
				method: 'POST',
				body: JSON.stringify({
					name: 'Anfrage Dach',
					typ: 'anfrage',
					betreff: 'Anfrage {{projekt}}',
					text: '{{anrede}},\n\nbitte um ein Angebot. {{tippfehler}}'
				})
			})
		);
		expect(r.status).toBe(201);
		expect(r.daten.warnung).toContain('{{tippfehler}}');
		expect((r.daten.vorlage as { html: string }).html).toContain('<p>');
	});

	it('beschreibt alle Routen in OpenAPI', () => {
		const doc = openApiDokument(BASIS, '1.2.3') as {
			paths: Record<string, Record<string, unknown>>;
		};
		for (const r of ROUTEN) expect(doc.paths[r.pfad]?.[r.methode.toLowerCase()]).toBeDefined();
		const post = doc.paths['/firmen'].post as {
			requestBody: { content: Record<string, { schema: { properties: object } }> };
		};
		expect(Object.keys(post.requestBody.content['application/json'].schema.properties)).toContain(
			'trotzDuplikat'
		);
	});
});

describe('MCP', () => {
	beforeEach(() => useTestDb());

	async function rpc(method: string, params: Record<string, unknown> = {}) {
		const res = await mcpAnfrage(
			new Request(`${BASIS}/mcp`, {
				method: 'POST',
				headers: {
					'content-type': 'application/json',
					accept: 'application/json, text/event-stream'
				},
				body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })
			}),
			'1.2.3'
		);
		expect(res.status).toBe(200);
		return (await res.json()) as { result: Record<string, unknown>; error?: unknown };
	}

	it('bietet die erlaubten Tools an, aber keine zum Senden oder Löschen', async () => {
		const init = await rpc('initialize', {
			protocolVersion: '2025-06-18',
			capabilities: {},
			clientInfo: { name: 'test', version: '1' }
		});
		expect((init.result.serverInfo as { name: string }).name).toBe('angebotssucher');
		const liste = await rpc('tools/list');
		const namen = (liste.result.tools as { name: string }[]).map((t) => t.name);
		for (const n of [
			'firma_anlegen',
			'firma_suchen',
			'kontakt_hinzufuegen',
			'vorlage_erstellen',
			'vorlagen_auflisten',
			'projekte_auflisten',
			'projekt_status',
			'angebote_vergleichen',
			'mailverlauf_lesen'
		]) {
			expect(namen).toContain(n);
		}
		expect(namen.some((n) => /senden|loeschen|status_setzen|angebot_anlegen/.test(n))).toBe(false);
	});

	it('legt Firmen „über KI“ an und meldet Duplikate', async () => {
		const r1 = await rpc('tools/call', {
			name: 'firma_anlegen',
			arguments: { name: 'Malerbetrieb Bunt', domains: ['maler-bunt.de'] }
		});
		const t1 = JSON.parse((r1.result.content as { text: string }[])[0].text) as {
			angelegt: boolean;
		};
		expect(t1.angelegt).toBe(true);
		expect(aktivitaeten({}, 5).find((e) => e.text.includes('Malerbetrieb Bunt'))?.quelle).toBe(
			'ki'
		);

		const r2 = await rpc('tools/call', {
			name: 'firma_anlegen',
			arguments: { name: 'Malerbetrieb Bunt GmbH' }
		});
		const t2 = JSON.parse((r2.result.content as { text: string }[])[0].text) as {
			angelegt: boolean;
		};
		expect(t2.angelegt).toBe(false);

		const r3 = await rpc('tools/call', { name: 'projekt_status', arguments: { projektId: 42 } });
		expect(r3.result.isError).toBe(true);
		expect((r3.result.content as { text: string }[])[0].text).toContain('nicht gefunden');
	});
});
