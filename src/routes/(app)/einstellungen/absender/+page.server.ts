import { z } from 'zod';
import { f, leseFormular } from '#lib/server/form.js';
import { bereinigeEditorHtml } from '#lib/server/mail/html.js';
import { getEinstellung, setEinstellung } from '#lib/server/services/einstellungen.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	absender: getEinstellung('absender'),
	signatur: getEinstellung('signatur.html')
});

export const actions: Actions = {
	default: async ({ request }) => {
		const form = await leseFormular(
			request,
			z.object({
				name: f.text(200),
				anschrift: f.text(1000),
				telefon: f.text(100),
				anzeigename: f.text(200),
				signatur: f.text(20000)
			})
		);
		if (!form.ok) return form.antwort;
		const { signatur, ...absender } = form.daten;
		setEinstellung('absender', absender);
		setEinstellung('signatur.html', bereinigeEditorHtml(signatur));
		return { ok: true };
	}
};
