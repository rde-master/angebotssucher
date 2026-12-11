import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { anmelden } from './hilfen';

const SEITEN = [
	'/',
	'/projekte',
	'/projekte/neu',
	'/firmen',
	'/firmen/neu',
	'/eingang',
	'/vorlagen',
	'/entwuerfe',
	'/suche?q=test',
	'/einstellungen/postfach',
	'/einstellungen/angebote',
	'/einstellungen/benachrichtigungen',
	'/einstellungen/api',
	'/einstellungen/sicherung',
	'/protokoll',
	'/neu',
	'/bibliotheken'
];

for (const theme of ['light', 'dark'] as const) {
	test(`Grobe Prüfung der Barrierefreiheit (${theme})`, async ({ page, context, baseURL }) => {
		await context.addCookies([{ name: 'theme', value: theme, url: baseURL! }]);
		await anmelden(page);
		const befunde: string[] = [];
		for (const pfad of SEITEN) {
			await page.goto(pfad);
			const ergebnis = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
				.analyze();
			for (const v of ergebnis.violations) {
				if (v.impact === 'serious' || v.impact === 'critical') {
					befunde.push(
						`${pfad}: ${v.id} (${v.impact}) – ${v.nodes
							.slice(0, 3)
							.map((n) => n.target.join(' '))
							.join(' | ')}`
					);
				}
			}
		}
		expect(befunde, befunde.join('\n')).toEqual([]);
	});
}
