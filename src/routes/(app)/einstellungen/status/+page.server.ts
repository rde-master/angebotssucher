import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { f, feld, leseFormular } from '#lib/server/form.js';
import {
	statusAktualisieren,
	statusAnlegen,
	statusListe,
	statusLoeschen,
	statusVerschieben
} from '#lib/server/services/stammdaten.js';
import type { Actions, PageServerLoad } from './$types';

const schema = z.object({
	id: f.optionalInt(),
	name: f.pflicht('Der Name', 60),
	farbe: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Ungültige Farbe'),
	abgeschlossen: f.checkbox()
});

export const load: PageServerLoad = () => ({ status: statusListe() });

export const actions: Actions = {
	speichern: async ({ request }) => {
		const form = await leseFormular(request, schema);
		if (!form.ok) return form.antwort;
		const { id, ...daten } = form.daten;
		if (id) statusAktualisieren(id, daten);
		else statusAnlegen(daten);
	},
	verschieben: async ({ request }) => {
		const fd = await request.formData();
		statusVerschieben(Number(feld(fd, 'id')), feld(fd, 'richtung') === 'hoch' ? -1 : 1);
	},
	loeschen: async ({ request }) => {
		const fd = await request.formData();
		try {
			statusLoeschen(Number(feld(fd, 'id')), Number(feld(fd, 'ersatzId')) || undefined);
		} catch (e) {
			return fail(400, { fehler: (e as Error).message });
		}
	}
};
