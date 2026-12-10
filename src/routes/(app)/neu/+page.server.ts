import fs from 'node:fs';
import path from 'node:path';
import { renderMarkdown } from '#lib/server/markdown.js';
import { setEinstellung } from '#lib/server/services/einstellungen.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	let text = '# Changelog\n\nNoch keine Einträge.';
	try {
		text = fs.readFileSync(path.resolve('CHANGELOG.md'), 'utf8');
	} catch {
		// Datei fehlt (z. B. in Tests): Platzhalter anzeigen
	}
	// Erste Überschrift wird von der Seite selbst gesetzt
	text = text.replace(/^# .*\n/, '');
	setEinstellung('app.zuletztGeseheneVersion', __APP_VERSION__);
	return { html: renderMarkdown(text) };
};

export const actions: Actions = {
	gesehen: () => {
		setEinstellung('app.zuletztGeseheneVersion', __APP_VERSION__);
		return { ok: true };
	}
};
