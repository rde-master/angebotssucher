import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { f, feld, leseFormular } from '#lib/server/form.js';
import { passwortAendern } from '#lib/server/services/auth.js';
import { getEinstellung, setEinstellung } from '#lib/server/services/einstellungen.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	maxVersuche: getEinstellung('login.maxVersuche'),
	sperrMinuten: getEinstellung('login.sperrMinuten')
});

export const actions: Actions = {
	passwort: async ({ request, locals }) => {
		const fd = await request.formData();
		const alt = feld(fd, 'alt');
		const neu = feld(fd, 'neu');
		if (neu !== feld(fd, 'neu2')) {
			return fail(400, { passwortFehler: 'Die neuen Passwörter stimmen nicht überein.' });
		}
		try {
			await passwortAendern(locals.benutzer!.id, alt, neu);
		} catch (error) {
			return fail(400, { passwortFehler: (error as Error).message });
		}
		return { passwortOk: true };
	},
	sperre: async ({ request }) => {
		const form = await leseFormular(
			request,
			z.object({ maxVersuche: f.int(1, 100), sperrMinuten: f.int(1, 1440) })
		);
		if (!form.ok) return form.antwort;
		setEinstellung('login.maxVersuche', form.daten.maxVersuche);
		setEinstellung('login.sperrMinuten', form.daten.sperrMinuten);
		return { sperreOk: true };
	}
};
