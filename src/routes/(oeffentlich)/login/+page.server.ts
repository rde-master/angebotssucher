import { fail, redirect } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import { setSessionCookie, sicheresZiel } from '#lib/server/http.js';
import { anmelden, hatBenutzer } from '#lib/server/services/auth.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (!hatBenutzer()) redirect(303, '/einrichtung');
	if (locals.benutzer) redirect(303, sicheresZiel(url.searchParams.get('ziel')));
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const benutzername = feld(form, 'benutzername');
		const passwort = feld(form, 'passwort');
		const result = await anmelden(benutzername, passwort);
		if (!result.ok) {
			if (result.grund === 'gesperrt') {
				const zeit = result.bis.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
				return fail(429, {
					benutzername,
					fehler: `Zu viele Fehlversuche. Die Anmeldung ist bis ${zeit} Uhr gesperrt.`
				});
			}
			return fail(400, {
				benutzername,
				fehler:
					result.verbleibend > 0
						? `Benutzername oder Passwort falsch. Noch ${result.verbleibend} Versuch(e) bis zur Sperre.`
						: 'Benutzername oder Passwort falsch.'
			});
		}
		setSessionCookie(cookies, result.token, result.laeuftAb, url.protocol === 'https:');
		redirect(303, sicheresZiel(url.searchParams.get('ziel')));
	}
};
