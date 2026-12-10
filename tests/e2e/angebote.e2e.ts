import { expect, test, type Page } from '@playwright/test';
import { anmelden } from './hilfen';

test.describe.configure({ mode: 'serial' });

const KENNUNG = Date.now().toString(36);
const FIRMA_A = `Zimmerei Lindgren ${KENNUNG}`;
const FIRMA_B = `Holzbau Quast ${KENNUNG}`;
const PROJEKT = `Carport ${KENNUNG}`;

function morgen(): string {
	const d = new Date(Date.now() + 86_400_000);
	const p = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

async function firmaAnlegen(page: Page, name: string) {
	await page.goto('/firmen/neu');
	await page.getByLabel('Firmenname').fill(name);
	await page.getByRole('button', { name: 'Firma anlegen' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
}

async function angebotErfassen(page: Page, firma: string, brutto: string) {
	await page.getByRole('link', { name: firma }).first().click();
	await page.getByRole('button', { name: '+ Angebot' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Bezeichnung').fill('Carport Lärche');
	await dialog.getByLabel('Betrag brutto (€)').fill(brutto);
	await dialog.getByRole('button', { name: 'Speichern' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByText(`${brutto},00 €`).first()).toBeVisible();
}

test('Angebote erfassen und im Preisvergleich sehen', async ({ page }) => {
	await anmelden(page);
	await firmaAnlegen(page, FIRMA_A);
	await firmaAnlegen(page, FIRMA_B);

	await page.goto('/projekte/neu');
	await page.getByLabel('Titel').fill(PROJEKT);
	await page.getByLabel('Budget gesamt').fill('10.000');
	await page.getByRole('button', { name: 'Projekt anlegen' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(PROJEKT);
	const projektUrl = page.url();

	await page.getByRole('button', { name: '+ Firmen' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel(`${FIRMA_A} auswählen`).check();
	await dialog.getByLabel(`${FIRMA_B} auswählen`).check();
	await dialog.getByRole('button', { name: /hinzufügen/ }).click();
	await expect(page.getByRole('row', { name: new RegExp(FIRMA_B) })).toBeVisible();

	await angebotErfassen(page, FIRMA_A, '9.500');
	await page.goto(projektUrl);
	await angebotErfassen(page, FIRMA_B, '12.300');
	await page.goto(projektUrl);

	const vergleich = page.getByRole('region', { name: 'Preisvergleich' });
	await expect(vergleich).toBeVisible();
	const diagramm = vergleich.getByRole('figure');
	await expect(diagramm.getByRole('link', { name: new RegExp(FIRMA_A) })).toContainText(
		'✓ günstigstes'
	);
	await expect(diagramm.getByRole('link', { name: new RegExp(FIRMA_B) })).toContainText(
		'▲ über Budget'
	);
	await expect(vergleich.getByRole('table')).toContainText('+2.800,00 €');

	// Die Firmenseite zeigt den aktuellen Preis im Projekt
	await page.goto('/firmen');
	await page.getByRole('link', { name: FIRMA_A }).first().click();
	await expect(
		page
			.getByRole('region', { name: 'Projekte' })
			.getByRole('listitem')
			.filter({ hasText: PROJEKT })
	).toContainText('9.500,00 €');
});

test('Termin anlegen und im Dashboard und Kalender-Abo sehen', async ({ page, request }) => {
	await anmelden(page);
	await page.goto('/projekte');
	await page.getByRole('link', { name: PROJEKT }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(PROJEKT);
	const projektUrl = page.url();
	await page.getByRole('link', { name: FIRMA_A }).first().click();

	await page.getByRole('button', { name: '+ Termin' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Datum und Uhrzeit').fill(`${morgen()}T10:30`);
	await dialog.getByLabel('Ort').fill('Gartenweg 7');
	await dialog.getByRole('button', { name: 'Speichern' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByText('Gartenweg 7').first()).toBeVisible();

	await page.goto(projektUrl);
	const termine = page.getByRole('region', { name: 'Anstehende Termine' });
	await expect(termine).toContainText(FIRMA_A);
	await expect(termine).toContainText('10:30');

	await page.goto('/einstellungen/kalender');
	page.once('dialog', (d) => void d.accept());
	await page
		.getByRole('button', { name: /Kalender-Abo einschalten|Neue Adresse erzeugen/ })
		.click();
	const feld = page.getByLabel('Abo-Adresse');
	await expect(feld).toBeVisible();
	const feedUrl = await feld.inputValue();
	expect(feedUrl).toMatch(/\/kalender\/[A-Za-z0-9_-]+\.ics$/);

	const feed = await request.get(new URL(feedUrl).pathname);
	expect(feed.status()).toBe(200);
	expect(feed.headers()['content-type']).toContain('text/calendar');
	const ics = await feed.text();
	expect(ics).toContain('BEGIN:VCALENDAR');
	expect(ics).toContain(FIRMA_A.slice(0, 20));

	const falsch = await request.get('/kalender/falscherTokenfalscherToken123.ics');
	expect(falsch.status()).toBe(404);

	// Neu laden zeigt die Adresse nicht wieder an
	await page.reload();
	await expect(page.getByLabel('Abo-Adresse')).toHaveCount(0);
	await expect(page.getByText('Status: aktiv')).toBeVisible();
});

test('Globale Suche mit Tastenkürzel', async ({ page }) => {
	await anmelden(page);
	await page.goto('/projekte');
	await page.locator('body').press('/');
	const suchfeld = page.getByRole('searchbox', { name: 'Suche' });
	await expect(suchfeld).toBeFocused();
	await suchfeld.fill(`lindgren ${KENNUNG}`);
	await suchfeld.press('Enter');
	await expect(page).toHaveURL(/\/suche\?q=/);
	const firmen = page.getByRole('region', { name: 'Firmen' });
	await expect(firmen.getByRole('link', { name: new RegExp(KENNUNG) })).toBeVisible();
	await expect(firmen.locator('mark').first()).toHaveText(/Lindgren/i);

	await page.getByRole('searchbox', { name: 'Suchbegriff' }).fill('gibtsnichtxyz');
	await page.getByRole('button', { name: 'Suchen' }).click();
	await expect(page.getByText('Keine Treffer für „gibtsnichtxyz“.')).toBeVisible();
});

test('Kriterium anlegen und im Angebotsformular nutzen', async ({ page }) => {
	await anmelden(page);
	await page.goto('/einstellungen/angebote');
	await page.getByRole('button', { name: '+ Kriterium' }).click();
	const felder = page.getByRole('textbox', { name: /Name des Kriteriums/ });
	await felder.last().fill('Holzart');
	await page.getByRole('button', { name: 'Kriterien speichern' }).click();
	await expect(page.getByText('Kriterien gespeichert.')).toBeVisible();

	await page.goto('/projekte');
	await page.getByRole('link', { name: PROJEKT }).click();
	await page.getByRole('link', { name: FIRMA_B }).first().click();
	await page.getByRole('button', { name: 'Bearbeiten' }).first().click();
	const dialog = page.getByRole('dialog');
	await dialog.getByText('Weitere Kriterien').click();
	await dialog.getByLabel('Holzart').fill('Douglasie');
	await dialog.getByRole('button', { name: 'Speichern' }).click();
	await expect(dialog).toBeHidden();
	await expect(page.getByText('Douglasie')).toBeVisible();
});
