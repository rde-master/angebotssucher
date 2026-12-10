import { fail, redirect } from '@sveltejs/kit';
import { leseFormular } from '#lib/server/form.js';
import { projektSchema } from '#lib/server/schemas.js';
import { projektAnlegen } from '#lib/server/services/projekte.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request }) => {
		const form = await leseFormular(request, projektSchema);
		if (!form.ok) return form.antwort;
		let id: number;
		try {
			id = projektAnlegen({ ...form.daten, budgetCent: form.daten.budget }).id;
		} catch (e) {
			return fail(400, { werte: form.werte, fehler: { titel: (e as Error).message } });
		}
		redirect(303, `/projekte/${id}`);
	}
};
