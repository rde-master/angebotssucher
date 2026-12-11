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

// Minimales PDF (pdf.js rekonstruiert die fehlende xref-Tabelle)
const PDF = Buffer.from(
	'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'
);

async function anfrageMessageId(): Promise<string> {
	const { ImapFlow } = await import('imapflow');
	const c = new ImapFlow({
		host: '127.0.0.1',
		port: 3143,
		secure: false,
		doSTARTTLS: false,
		auth: { user: FIRMA, pass: 'x' },
		logger: false
	});
	await c.connect();
	try {
		const lock = await c.getMailboxLock('INBOX');
		try {
			const m = await c.fetchOne('1', { envelope: true });
			return (m && m.envelope?.messageId) || '';
		} finally {
			lock.release();
		}
	} finally {
		await c.logout();
	}
}

test('Antworten abrufen, zuordnen, Angebot markieren und antworten', async ({ page }) => {
	const nodemailer = (await import('nodemailer')).default;
	const smtp = nodemailer.createTransport({
		host: '127.0.0.1',
		port: 3025,
		secure: false,
		ignoreTLS: true
	});
	const messageId = await anfrageMessageId();
	expect(messageId).toContain('.as@');
	// Antwort der Firma mit Angebot und eine Antwort von einer unbekannten Adresse
	await smtp.sendMail({
		from: `Frau Klar <${FIRMA}>`,
		to: ICH,
		subject: 'AW: Anfrage: Neue Fenster',
		text: 'Guten Tag, anbei unser Angebot. Wann passt ein Aufmaß?',
		inReplyTo: messageId,
		references: messageId,
		attachments: [{ filename: 'Angebot-4711.pdf', content: PDF, contentType: 'application/pdf' }]
	});
	await smtp.sendMail({
		from: 'Chef Klar <chef.klar@gmail.com>',
		to: ICH,
		subject: 'AW: Anfrage: Neue Fenster',
		text: 'Ich melde mich auch noch.',
		inReplyTo: messageId,
		references: messageId
	});

	await anmelden(page);
	await page.goto('/eingang');
	await page.getByRole('button', { name: 'Jetzt abrufen' }).click();
	await expect(page.getByText('2 neue Mail(s) übernommen, 1 zum Zuordnen.')).toBeVisible();

	// Unbekannten Absender zuordnen und als Kontakt speichern
	await expect(page.getByText('Chef Klar <chef.klar@gmail.com>', { exact: false })).toBeVisible();
	await expect(page.getByLabel('Firma im Projekt')).toHaveValue(/\d+/);
	await page.getByLabel('chef.klar@gmail.com als Kontakt der Firma speichern').check();
	await page.getByRole('button', { name: 'Zuordnen' }).click();
	await expect(page.getByText('Keine Mails zum Zuordnen.')).toBeVisible();

	// Dashboard zeigt neue Mails, Status „Antwort erhalten“
	await page.goto('/projekte');
	await page.getByRole('link', { name: 'Neue Fenster' }).click();
	await expect(page.getByRole('link', { name: '✉ 2 neu' })).toBeVisible();
	await page.getByRole('link', { name: '✉ 2 neu' }).click();
	await expect(page.getByRole('heading', { name: 'Mailverlauf' })).toBeVisible();
	await expect(page.getByLabel('Status')).toHaveValue(/\d+/);
	expect(
		await page.getByLabel('Status').evaluate((s: HTMLSelectElement) => s.selectedOptions[0].text)
	).toBe('Antwort erhalten');

	// Mail mit Anhang öffnen, PDF-Vorschau, als Angebot markieren
	await page
		.getByRole('listitem')
		.filter({ hasText: 'Angebot-4711.pdf' })
		.getByRole('link', { name: 'Öffnen' })
		.click();
	await expect(page.getByRole('heading', { name: 'AW: Anfrage: Neue Fenster' })).toBeVisible();
	await page.getByRole('button', { name: 'Vorschau', exact: true }).click();
	await expect(page.getByLabel('Angebot-4711.pdf, Seite 1 von 1')).toBeVisible({ timeout: 10_000 });
	await page.getByRole('button', { name: 'Als Angebot markieren' }).click();
	const dialog = page.getByRole('dialog');
	await expect(dialog.getByLabel('Bezeichnung')).toHaveValue('Angebot-4711');
	await dialog.getByLabel('Betrag brutto (€)').fill('12.345,67');
	await dialog.getByRole('button', { name: 'Angebot speichern' }).click();
	await expect(page.getByText('Angebot gespeichert.')).toBeVisible();

	// Rückfrage markieren und antworten
	await page.getByRole('button', { name: 'Als „Rückfrage offen“ markieren' }).click();
	await expect(page.getByRole('button', { name: 'Rückfrage erledigt' })).toBeVisible();
	await page.getByRole('link', { name: 'Antworten' }).click();
	await expect(page.getByRole('textbox', { name: /^An(\s|$)/ })).toHaveValue(FIRMA);
	await expect(page.getByRole('textbox', { name: 'Betreff' })).toHaveValue(
		'AW: Anfrage: Neue Fenster'
	);
	await expect(
		page.frameLocator('iframe[title="Mailvorschau"]').getByText('Sehr geehrte Frau Klar,')
	).toBeVisible();
	await page.getByRole('button', { name: 'Antwort senden' }).click();
	await expect(page.getByText('Die Antwort wurde in die Warteschlange gelegt')).toBeVisible();
	// Die Rückfrage verschwindet, sobald die Antwort tatsächlich gesendet wurde
	await expect
		.poll(
			async () => {
				await page.reload();
				return page.getByText(/Antwort an Fenster Klar KG gesendet/).count();
			},
			{ timeout: 15_000 }
		)
		.toBeGreaterThan(0);
	await expect(page.getByText('Rückfrage offen:')).toHaveCount(0);
	await expect(page.getByText('12.345,67 €').first()).toBeVisible();
	expect(
		await page.getByLabel('Status').evaluate((s: HTMLSelectElement) => s.selectedOptions[0].text)
	).toBe('Angebot liegt vor');
});
