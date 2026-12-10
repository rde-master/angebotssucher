// Erzeugt die PNG-App-Icons aus static/icon.svg (einmalig bei Änderungen am Icon ausführen).
// Aufruf: node scripts/icons.mjs
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../static/icon.svg', import.meta.url), 'utf8');
const ziele = [
	{ datei: 'icon-192.png', groesse: 192, rand: 0 },
	{ datei: 'icon-512.png', groesse: 512, rand: 0 },
	{ datei: 'icon-maskable-512.png', groesse: 512, rand: 0.1 },
	{ datei: 'apple-touch-icon.png', groesse: 180, rand: 0 }
];

const browser = await chromium.launch();
for (const { datei, groesse, rand } of ziele) {
	const page = await browser.newPage({ viewport: { width: groesse, height: groesse } });
	const innen = Math.round(groesse * (1 - 2 * rand));
	// maskable: voller Hintergrund, Motiv in der sicheren Zone; apple: ohne Rundung (iOS rundet selbst)
	const inhalt = svg.replace(
		'rx="14"',
		rand > 0 || datei.startsWith('apple') ? 'rx="0"' : 'rx="14"'
	);
	await page.setContent(
		`<html><body style="margin:0;background:${rand > 0 || datei.startsWith('apple') ? '#2563eb' : 'transparent'};display:grid;place-items:center;width:${groesse}px;height:${groesse}px">
		<div style="width:${innen}px;height:${innen}px">${inhalt.replace('<svg ', `<svg width="${innen}" height="${innen}" `)}</div></body></html>`
	);
	await page.screenshot({
		path: `static/${datei}`,
		omitBackground: rand === 0 && !datei.startsWith('apple')
	});
	await page.close();
}
await browser.close();
console.log('Icons erzeugt');
