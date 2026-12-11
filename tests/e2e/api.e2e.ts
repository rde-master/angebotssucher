import { expect, test, type Page } from '@playwright/test';
import { anmelden } from './hilfen';

test.describe.configure({ mode: 'serial' });

const KENNUNG = Date.now().toString(36);

async function tokenErstellen(page: Page, name: string, typ: string): Promise<string> {
	await page.goto('/einstellungen/api');
	await page.getByLabel('Name').fill(name);
	await page.getByLabel('Typ').selectOption({ label: typ });
	await page.getByRole('button', { name: 'Token erstellen' }).click();
	const block = page.getByLabel('Token', { exact: true });
	await expect(block.first()).toBeVisible();
	return (await block.first().innerText()).trim();
}

test('REST-API mit Token, OpenAPI und Widerruf', async ({ page, request }) => {
	await anmelden(page);
	const token = await tokenErstellen(page, `Skript ${KENNUNG}`, 'REST-API');
	expect(token).toMatch(/^as_api_/);
	await expect(page.getByText('curl -H')).toBeVisible();

	const ohne = await request.get('/api/v1/projekte');
	expect(ohne.status()).toBe(401);

	const headers = { authorization: `Bearer ${token}` };
	const anlegen = await request.post('/api/v1/firmen', {
		headers,
		data: { name: `API-Firma ${KENNUNG}`, telefon: '0123 4567' }
	});
	expect(anlegen.status()).toBe(201);
	const suche = await request.get(`/api/v1/firmen?suche=${KENNUNG}`, { headers });
	expect(((await suche.json()) as { name: string }[]).map((f) => f.name)).toContain(
		`API-Firma ${KENNUNG}`
	);

	const openapi = await request.get('/api/v1/openapi.json');
	expect(openapi.status()).toBe(200);
	expect(((await openapi.json()) as { openapi: string }).openapi).toBe('3.1.0');

	// Änderung erscheint in der Timeline als „über API“
	await page.goto('/firmen');
	await page.getByRole('link', { name: `API-Firma ${KENNUNG}` }).click();
	await expect(page.getByText('über API').first()).toBeVisible();

	await page.goto('/einstellungen/api');
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: `Token Skript ${KENNUNG} widerrufen` }).click();
	await expect(page.getByText('Token widerrufen.')).toBeVisible();
	expect((await request.get('/api/v1/projekte', { headers })).status()).toBe(401);
});

test('MCP-Token mit Konfigurationsblock und Tool-Aufruf', async ({ page, request }) => {
	await anmelden(page);
	const token = await tokenErstellen(page, `Claude ${KENNUNG}`, 'MCP (KI)');
	expect(token).toMatch(/^as_mcp_/);
	const konfig = page.getByLabel('claude_desktop_config.json', { exact: true });
	await expect(konfig).toContainText('mcp-remote');
	await expect(konfig).toContainText(`Bearer ${token}`);

	const rpc = (method: string, params: object, mitToken = true) =>
		request.post('/mcp', {
			headers: {
				accept: 'application/json, text/event-stream',
				...(mitToken && { authorization: `Bearer ${token}` })
			},
			data: { jsonrpc: '2.0', id: 1, method, params }
		});

	expect((await rpc('tools/list', {}, false)).status()).toBe(401);
	// MCP-Clients (mcp-remote) prüfen OAuth-Discovery: JSON-404 statt Umleitung auf die Loginseite
	const discovery = await request.get('/.well-known/oauth-protected-resource/mcp', {
		maxRedirects: 0
	});
	expect(discovery.status()).toBe(404);
	expect(discovery.headers()['content-type']).toContain('application/json');
	const init = await rpc('initialize', {
		protocolVersion: '2025-06-18',
		capabilities: {},
		clientInfo: { name: 'e2e', version: '1' }
	});
	expect(init.status()).toBe(200);
	const aufruf = await rpc('tools/call', {
		name: 'firma_anlegen',
		arguments: { name: `KI-Firma ${KENNUNG}` }
	});
	const ergebnis = (await aufruf.json()) as { result: { content: { text: string }[] } };
	expect(ergebnis.result.content[0].text).toContain('"angelegt": true');

	await page.goto('/firmen');
	await page.getByRole('link', { name: `KI-Firma ${KENNUNG}` }).click();
	await expect(page.getByText('über KI').first()).toBeVisible();
});

test('Widget-Skript und Widget-Endpunkt', async ({ page, request }) => {
	await anmelden(page);
	await page.goto('/einstellungen/widget');
	await page.getByRole('button', { name: 'Skript erzeugen' }).click();
	const skript = page.getByLabel('Scriptable-Skript', { exact: true });
	await expect(skript).toContainText('ListWidget');
	const text = await skript.innerText();
	const token = /const TOKEN = "([^"]+)"/.exec(text)?.[1];
	expect(token).toMatch(/^as_wid_/);

	const widget = await request.get('/api/v1/widget', {
		headers: { authorization: `Bearer ${token}` }
	});
	expect(widget.status()).toBe(200);
	const daten = (await widget.json()) as Record<string, unknown>;
	expect(daten).toHaveProperty('offeneAntworten');
	expect(daten).toHaveProperty('termine');
	// Widget-Token darf sonst nichts lesen
	const anderes = await request.get('/api/v1/projekte', {
		headers: { authorization: `Bearer ${token}` }
	});
	expect(anderes.status()).toBe(401);
});
