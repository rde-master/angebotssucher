import { expect, test } from '@playwright/test';

test('Healthcheck meldet ok und die Version', async ({ request }) => {
	const response = await request.get('/health');
	expect(response.status()).toBe(200);
	const body = (await response.json()) as { status: string; version: string };
	expect(body.status).toBe('ok');
	expect(body.version).toMatch(/^\d+\.\d+\.\d+/);
});

test('Startseite ist auf Deutsch und zeigt den App-Namen', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('lang', 'de');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Angebotssucher');
});
