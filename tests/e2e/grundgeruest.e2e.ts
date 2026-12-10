import { expect, test } from '@playwright/test';
import { anmelden, BENUTZER, PASSWORT } from './hilfen';

test.describe.configure({ mode: 'serial' });

test('Healthcheck meldet ok und die Version', async ({ request }) => {
	const response = await request.get('/health');
	expect(response.status()).toBe(200);
	const body = (await response.json()) as { status: string; version: string };
	expect(body.status).toBe('ok');
	expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
});

test('Einrichtung, Startseite und Abmelden', async ({ page }) => {
	await anmelden(page);
	await expect(page.locator('html')).toHaveAttribute('lang', 'de');
	await expect(page.getByRole('contentinfo')).toContainText('Angebotssucher');

	await page.getByRole('button', { name: /Abmelden/ }).click();
	await expect(page).toHaveURL(/\/login/);
	await page.goto('/einstellungen');
	await expect(page).toHaveURL(/\/login\?ziel=/);
});

test('Falsches Passwort wird abgelehnt, richtiges führt zum Ziel', async ({ page }) => {
	await page.goto('/login?ziel=/neu');
	await page.getByLabel('Benutzername').fill(BENUTZER);
	await page.getByLabel('Passwort').fill('falsch-falsch');
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page.getByRole('alert')).toContainText('falsch');
	await page.getByLabel('Passwort').fill(PASSWORT);
	await page.getByRole('button', { name: 'Anmelden' }).click();
	await expect(page).toHaveURL(/\/neu$/);
	await expect(page.getByRole('heading', { name: 'Was ist neu' })).toBeVisible();
});

test('Farbschema wird gespeichert', async ({ page }) => {
	await anmelden(page);
	await page.getByRole('radio', { name: 'Dunkel' }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('Verwendete Bibliotheken werden angezeigt', async ({ page }) => {
	await anmelden(page);
	await page.goto('/bibliotheken');
	await expect(page.getByRole('link', { name: 'better-sqlite3', exact: true })).toBeVisible();
	await expect(page.getByText(/SQLite \d+\.\d+/).first()).toBeVisible();
});

test('PWA-Manifest ist erreichbar', async ({ request }) => {
	const response = await request.get('/manifest.webmanifest');
	expect(response.status()).toBe(200);
	const manifest = (await response.json()) as { name: string };
	expect(manifest.name).toBe('Angebotssucher');
});
