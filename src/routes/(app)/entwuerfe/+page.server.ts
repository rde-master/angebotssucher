import { feld } from '#lib/server/form.js';
import { entwuerfe, entwurfLoeschen } from '#lib/server/services/entwuerfe.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ entwuerfe: entwuerfe() });

export const actions: Actions = {
	loeschen: async ({ request }) => {
		entwurfLoeschen(Number(feld(await request.formData(), 'id')));
	}
};
