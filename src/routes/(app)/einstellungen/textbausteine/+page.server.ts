import { fail } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import {
	textbausteine,
	textbausteinLoeschen,
	textbausteinSpeichern
} from '#lib/server/services/vorlagen.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ textbausteine: textbausteine() });

export const actions: Actions = {
	speichern: async ({ request }) => {
		const fd = await request.formData();
		try {
			textbausteinSpeichern(
				{ name: feld(fd, 'name'), kuerzel: feld(fd, 'kuerzel') || null, html: feld(fd, 'html') },
				Number(feld(fd, 'id')) || undefined
			);
		} catch (e) {
			return fail(400, { fehler: (e as Error).message });
		}
		return { ok: true };
	},
	loeschen: async ({ request }) => {
		textbausteinLoeschen(Number(feld(await request.formData(), 'id')));
	}
};
