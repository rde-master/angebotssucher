import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { anmelden } from './hilfen';

const KENNUNG = Date.now().toString(36);

test('Backup herunterladen und wiederherstellen', async ({ page }, testInfo) => {
	await anmelden(page);
	await page.goto('/firmen/neu');
	await page.getByLabel('Firmenname').fill(`Gesichert ${KENNUNG}`);
	await page.getByRole('button', { name: 'Firma anlegen' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(`Gesichert ${KENNUNG}`);

	await page.goto('/einstellungen/sicherung');
	await expect(page.getByRole('region', { name: 'Speicherplatz' })).toContainText('Datenbank');
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('link', { name: 'Backup herunterladen' }).click()
	]);
	expect(download.suggestedFilename()).toMatch(/^angebotssucher-backup-.*\.zip$/);
	const zip = testInfo.outputPath('backup.zip');
	await download.saveAs(zip);
	expect(fs.statSync(zip).size).toBeGreaterThan(1000);

	await page.goto('/firmen/neu');
	await page.getByLabel('Firmenname').fill(`Danach ${KENNUNG}`);
	await page.getByRole('button', { name: 'Firma anlegen' }).click();
	await expect(page.getByRole('heading', { level: 1 })).toContainText(`Danach ${KENNUNG}`);

	await page.goto('/einstellungen/sicherung');
	await page.getByLabel('Backup-Datei (.zip)').setInputFiles(zip);
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Wiederherstellen' }).click();
	await expect(page.getByText('Sicherung wiederhergestellt.')).toBeVisible({ timeout: 30_000 });
	await page.waitForURL((u) => !u.pathname.startsWith('/einstellungen'));

	await anmelden(page);
	await page.goto(`/firmen?suche=${KENNUNG}`);
	await expect(page.getByRole('link', { name: `Gesichert ${KENNUNG}` })).toBeVisible();
	await expect(page.getByRole('link', { name: `Danach ${KENNUNG}` })).toHaveCount(0);
});
