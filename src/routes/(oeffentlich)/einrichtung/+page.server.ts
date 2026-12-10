import { fail, redirect } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import { setSessionCookie } from '#lib/server/http.js';
import { anmelden, benutzerAnlegen, hatBenutzer } from '#lib/server/services/auth.js';
import { setEinstellung } from '#lib/server/services/einstellungen.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (hatBenutzer()) redirect(303, '/login');
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		if (hatBenutzer()) redirect(303, '/login');
		const form = await request.formData();
		const benutzername = feld(form, 'benutzername').trim();
		const passwort = feld(form, 'passwort');
		const wiederholung = feld(form, 'passwort2');
		if (passwort !== wiederholung) {
			return fail(400, { benutzername, fehler: 'Die Passwörter stimmen nicht überein.' });
		}
		try {
			await benutzerAnlegen(benutzername, passwort);
		} catch (error) {
			return fail(400, { benutzername, fehler: (error as Error).message });
		}
		setEinstellung('app.zuletztGeseheneVersion', __APP_VERSION__);
		const result = await anmelden(benutzername, passwort);
		if (result.ok)
			setSessionCookie(cookies, result.token, result.laeuftAb, url.protocol === 'https:');
		redirect(303, '/');
	}
};
