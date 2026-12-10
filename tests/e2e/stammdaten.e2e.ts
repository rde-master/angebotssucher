import { expect, test } from '@playwright/test';
import { anmelden } from './hilfen';

test.describe.configure({ mode: 'serial' });

test('Firma mit Kontakt anlegen, Duplikat erkennen', async ({ page }) => {
	await anmelden(page);
	await page.goto('/firmen/neu');
	await page.getByLabel('Firmenname').fill('Dachdeckerei Sturm GmbH');
	await page.getByLabel('Dach', { exact: true }).check();
	await page.getByLabel('Website').fill('www.dach-sturm.de');
	await page.getByRole('button', { name: 'Firma anlegen' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText('Dachdeckerei Sturm GmbH');
	await expect(page.getByText('dach-sturm.de', { exact: true })).toBeVisible();

	await page.getByRole('button', { name: '+ Kontakt' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Anrede').selectOption('herr');
	await dialog.getByLabel('Nachname').fill('Sturm');
	await dialog.getByLabel('E-Mail').fill('info@dach-sturm.de');
	await dialog.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('„Sehr geehrter Herr Sturm“')).toBeVisible();

	await page.goto('/firmen/neu');
	await page.getByLabel('Firmenname').fill('Dachdeckerei Sturm');
	await page.getByRole('button', { name: 'Firma anlegen' }).click();
	await expect(page.getByText('Mögliche Duplikate gefunden')).toBeVisible();
});

test('Projekt anlegen, Firma zuordnen, Status, Aufgabe und Notiz', async ({ page }) => {
	await anmelden(page);
	await page.goto('/projekte/neu');
	await page.getByLabel('Titel').fill('Dachsanierung 2027');
	await page.getByLabel('Budget gesamt').fill('45.000');
	await page.getByRole('button', { name: 'Projekt anlegen' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dachsanierung 2027');

	await page.getByRole('button', { name: '+ Firmen' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Dachdeckerei Sturm GmbH auswählen').check();
	await dialog.getByRole('button', { name: /hinzufügen/ }).click();
	const zeile = page.getByRole('row', { name: /Dachdeckerei Sturm GmbH/ });
	await expect(zeile).toContainText('Dach');

	await zeile.getByLabel(/Status von/).selectOption({ label: 'Angefragt' });
	await expect(page.getByText('Vorgemerkt → Angefragt')).toBeVisible();

	await page.getByLabel('Neue Aufgabe').fill('Pläne beim Architekten holen');
	await page.getByRole('button', { name: 'Hinzufügen' }).click();
	await expect(page.getByText('Pläne beim Architekten holen').first()).toBeVisible();

	await page.getByLabel('Neue Notiz').fill('Gerüst wird **gestellt**');
	await page.getByRole('button', { name: 'Notiz speichern' }).click();
	await expect(page.locator('strong', { hasText: 'gestellt' })).toBeVisible();

	await page.getByRole('link', { name: 'Dachdeckerei Sturm GmbH' }).first().click();
	await expect(page.getByText('Anrede in Mails: „Sehr geehrter Herr Sturm“')).toBeVisible();
});
