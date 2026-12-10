import { fail, redirect } from '@sveltejs/kit';
import { leseFormular, parseBetrag } from '#lib/server/form.js';
import { projektIdAus } from '#lib/server/routen.js';
import { projektSchema } from '#lib/server/schemas.js';
import {
	projektAktualisieren,
	projektBudgets,
	projektBudgetsSetzen,
	projektFirmen,
	projektHolen,
	projektLoeschen
} from '#lib/server/services/projekte.js';
import { gewerkeListe } from '#lib/server/services/stammdaten.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const id = projektIdAus(params);
	const genutzt = new Set(projektFirmen(id).map((f) => f.gewerkId));
	const budgets = projektBudgets(id);
	return {
		projekt: projektHolen(id)!,
		budgets,
		gewerke: gewerkeListe().filter(
			(g) => genutzt.has(g.id) || budgets.some((b) => b.gewerkId === g.id)
		),
		alleGewerke: gewerkeListe()
	};
};

export const actions: Actions = {
	speichern: async ({ request, params }) => {
		const id = projektIdAus(params);
		const form = await leseFormular(request, projektSchema);
		if (!form.ok) return form.antwort;
		const budgets: { gewerkId: number; budgetCent: number | null }[] = [];
		for (const [key, value] of form.fd.entries()) {
			const m = /^budget_(\d+)$/.exec(key);
			if (m && typeof value === 'string' && value.trim()) {
				const cent = parseBetrag(value);
				if (cent === null)
					return fail(400, {
						werte: form.werte,
						fehler: { budget: 'Ungültiges Budget je Gewerk' }
					});
				budgets.push({ gewerkId: Number(m[1]), budgetCent: cent });
			}
		}
		projektAktualisieren(id, { ...form.daten, budgetCent: form.daten.budget });
		projektBudgetsSetzen(id, budgets);
		redirect(303, `/projekte/${id}`);
	},
	loeschen: ({ params }) => {
		projektLoeschen(projektIdAus(params));
		redirect(303, '/projekte');
	}
};
