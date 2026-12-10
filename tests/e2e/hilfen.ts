import { expect, type Page } from '@playwright/test';

export const BENUTZER = 'tester';
export const PASSWORT = 'e2e-passwort-123';

/** Richtet beim ersten Aufruf den Zugang ein, sonst meldet es an. */
export async function anmelden(page: Page) {
	await page.goto('/');
	if (page.url().includes('/einrichtung')) {
		await page.getByLabel('Benutzername').fill(BENUTZER);
		await page.getByLabel('Passwort', { exact: false }).first().fill(PASSWORT);
		await page.getByLabel('Passwort wiederholen').fill(PASSWORT);
		await page.getByRole('button', { name: 'Zugang anlegen' }).click();
	} else if (page.url().includes('/login')) {
		await page.getByLabel('Benutzername').fill(BENUTZER);
		await page.getByLabel('Passwort').fill(PASSWORT);
		await page.getByRole('button', { name: 'Anmelden' }).click();
	}
	await expect(page.getByRole('navigation', { name: 'Hauptnavigation' })).toBeVisible();
}
