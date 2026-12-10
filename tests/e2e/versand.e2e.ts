import { expect, test } from '@playwright/test';
import { anmelden } from './hilfen';

test.describe.configure({ mode: 'serial' });
test.skip(process.env.MAIL_TEST !== '1', 'Benötigt den Test-Mailserver (MAIL_TEST=1)');

const ICH = `ich-e2e-${Date.now()}@test.local`;
const FIRMA = `angebot-${Date.now()}@fenster-klar.test`;

test('Postfach einrichten und Verbindung testen', async ({ page }) => {
	await anmelden(page);
	await page.goto('/einstellungen/postfach');
	await page.getByLabel('Absenderadresse').fill(ICH);
	const imap = page.getByRole('group', { name: 'Empfang (IMAP)' });
	await imap.getByLabel('Server').fill('127.0.0.1');
	await imap.getByLabel('Verschlüsselung').selectOption('keine');
	await imap.getByLabel('Port').fill('3143');
	await imap.getByLabel('Benutzername').fill(ICH);
	await imap.getByLabel(/Passwort/).fill('geheim');
	const smtp = page.getByRole('group', { name: 'Versand (SMTP)' });
	await smtp.getByLabel('Server').fill('127.0.0.1');
	await smtp.getByLabel('Verschlüsselung').selectOption('keine');
	await smtp.getByLabel('Port').fill('3025');
	await page.getByLabel('Pause zwischen zwei Mails').fill('0');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Gespeichert.')).toBeVisible();
	await smtp.getByRole('button', { name: 'Verbindung testen' }).click();
	await expect(page.getByText('SMTP-Verbindung erfolgreich.')).toBeVisible();
	await page
		.getByRole('group', { name: 'Empfang (IMAP)' })
		.getByRole('button', { name: 'Verbindung testen' })
		.click();
	await expect(page.getByText(/IMAP-Verbindung erfolgreich/)).toBeVisible();
});

test('Vorlage anlegen und an eine Firma senden', async ({ page }) => {
	await anmelden(page);
	await page.goto('/einstellungen/absender');
	await page.getByLabel('Name', { exact: true }).fill('Erika Muster');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Gespeichert.')).toBeVisible();

	await page.goto('/vorlagen');
	await page.getByRole('button', { name: '+ Vorlage anlegen' }).click();
	await expect(page.getByRole('textbox', { name: 'Betreff' })).toHaveValue('Anfrage: {{projekt}}');
	await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Anfrage Fenster');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Gespeichert.')).toBeVisible();

	// Firma und Projekt
	await page.goto('/firmen/neu');
	await page.getByLabel('Firmenname').fill('Fenster Klar KG');
	await page.getByRole('button', { name: 'Firma anlegen' }).click();
	await page.getByRole('button', { name: '+ Kontakt' }).click();
	await page.getByRole('dialog').getByLabel('Anrede').selectOption('frau');
	await page.getByRole('dialog').getByLabel('Nachname').fill('Klar');
	await page.getByRole('dialog').getByLabel('E-Mail').fill(FIRMA);
	await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText(FIRMA)).toBeVisible();

	await page.goto('/projekte/neu');
	await page.getByLabel('Titel').fill('Neue Fenster');
	await page.getByRole('button', { name: 'Projekt anlegen' }).click();
	await page.getByRole('button', { name: '+ Firmen' }).click();
	await page.getByRole('dialog').getByLabel('Fenster Klar KG auswählen').check();
	await page
		.getByRole('dialog')
		.getByRole('button', { name: /hinzufügen/ })
		.click();
	await expect(page.getByRole('row', { name: /Fenster Klar KG/ })).toBeVisible();

	await page.getByRole('link', { name: 'Mail senden' }).click();
	await expect(page.getByRole('heading', { name: 'Mail an Firmen senden' })).toBeVisible();
	await page.getByLabel('Vorlage').selectOption({ label: 'Anfrage Fenster' });
	const vorschau = page.frameLocator('iframe[title="Mailvorschau"]');
	await expect(vorschau.getByText('Sehr geehrte Frau Klar,')).toBeVisible();
	await expect(page.getByText('Betreff: Anfrage: Neue Fenster')).toBeVisible();

	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: '1 Mail(s) senden' }).click();
	await expect(page.getByText('1 von 1 Mail(s) gesendet.')).toBeVisible({ timeout: 15_000 });
	await expect(
		page.getByRole('row', { name: /Fenster Klar KG/ }).getByLabel(/Status von/)
	).toHaveValue(/\d+/);
	await expect(page.getByText(/Anfrage an Fenster Klar KG gesendet/)).toBeVisible();
	const statusText = await page
		.getByRole('row', { name: /Fenster Klar KG/ })
		.getByLabel(/Status von/)
		.evaluate((s: HTMLSelectElement) => s.selectedOptions[0].textContent);
	expect(statusText).toBe('Angefragt');
});
