import { fail, redirect } from '@sveltejs/kit';
import { leseFormular } from '#lib/server/form.js';
import { firmaSchema } from '#lib/server/schemas.js';
import { firmaAnlegen, moeglicheDuplikate } from '#lib/server/services/firmen.js';
import { gewerkeListe } from '#lib/server/services/stammdaten.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	gewerke: gewerkeListe(),
	vorauswahlGewerk: Number(url.searchParams.get('gewerk')) || null,
	zurueck: url.searchParams.get('projekt')
});

export const actions: Actions = {
	default: async ({ request, url }) => {
		const form = await leseFormular(request, firmaSchema);
		if (!form.ok) return form.antwort;
		const { bestaetigt, ...daten } = form.daten;
		if (!bestaetigt) {
			const duplikate = moeglicheDuplikate({ name: daten.name, domains: daten.domains });
			if (duplikate.length) return fail(409, { werte: form.werte, fehler: {}, duplikate });
		}
		let id: number;
		try {
			id = firmaAnlegen(daten).id;
		} catch (error) {
			return fail(400, { werte: form.werte, fehler: { domains: (error as Error).message } });
		}
		const projekt = Number(url.searchParams.get('projekt'));
		redirect(303, projekt ? `/projekte/${projekt}?hinzufuegen=${id}` : `/firmen/${id}?neu=1`);
	}
};
