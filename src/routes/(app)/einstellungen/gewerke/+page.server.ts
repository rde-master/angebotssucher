import { fail } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import {
	gewerkAnlegen,
	gewerkeListe,
	gewerkLoeschen,
	gewerkUmbenennen,
	gewerkVerschieben
} from '#lib/server/services/stammdaten.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ gewerke: gewerkeListe() });

export const actions: Actions = {
	anlegen: async ({ request }) => {
		const name = feld(await request.formData(), 'name');
		if (!name.trim()) return fail(400, { fehler: 'Bitte einen Namen eingeben.' });
		gewerkAnlegen(name);
	},
	umbenennen: async ({ request }) => {
		const fd = await request.formData();
		try {
			gewerkUmbenennen(Number(feld(fd, 'id')), feld(fd, 'name'));
		} catch (e) {
			return fail(400, { fehler: (e as Error).message });
		}
	},
	verschieben: async ({ request }) => {
		const fd = await request.formData();
		gewerkVerschieben(Number(feld(fd, 'id')), feld(fd, 'richtung') === 'hoch' ? -1 : 1);
	},
	loeschen: async ({ request }) => {
		gewerkLoeschen(Number(feld(await request.formData(), 'id')));
	}
};
