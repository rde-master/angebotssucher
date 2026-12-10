import { error, fail, redirect } from '@sveltejs/kit';
import { feld, leseFormular } from '#lib/server/form.js';
import { ladeNotizen, notizAktionen } from '#lib/server/notiz-aktionen.js';
import { firmaSchema, kontaktSchema } from '#lib/server/schemas.js';
import { aktivitaeten } from '#lib/server/services/aktivitaet.js';
import {
	anredeFuer,
	firmaAktualisieren,
	firmaHolen,
	firmaLoeschen,
	kontaktLoeschen,
	kontaktSpeichern,
	kontakteDerFirma,
	moeglicheDuplikate,
	projekteDerFirma
} from '#lib/server/services/firmen.js';
import { gewerkeListe } from '#lib/server/services/stammdaten.js';
import type { Actions, PageServerLoad } from './$types';

function id(params: { id: string }) {
	const n = Number(params.id);
	if (!Number.isInteger(n)) error(404, 'Firma nicht gefunden');
	return n;
}

export const load: PageServerLoad = ({ params }) => {
	const firmaId = id(params);
	const firma = firmaHolen(firmaId);
	if (!firma) error(404, 'Firma nicht gefunden');
	const kontakte = kontakteDerFirma(firmaId).map((k) => ({ ...k, briefanrede: anredeFuer(k) }));
	return {
		firma,
		kontakte,
		projekte: projekteDerFirma(firmaId),
		notizen: ladeNotizen({ firmaId }),
		gewerke: gewerkeListe(),
		aktivitaeten: aktivitaeten({ firmaId }, 30),
		duplikate: moeglicheDuplikate(
			{
				name: firma.name,
				domains: firma.domains,
				emails: kontakte.map((k) => k.email ?? '').filter(Boolean)
			},
			firmaId
		)
	};
};

export const actions: Actions = {
	speichern: async ({ request, params }) => {
		const form = await leseFormular(request, firmaSchema);
		if (!form.ok) return form.antwort;
		const { bestaetigt: _b, ...daten } = form.daten;
		void _b;
		try {
			firmaAktualisieren(id(params), daten);
		} catch (e) {
			return fail(400, { werte: form.werte, fehler: { domains: (e as Error).message } });
		}
		return { gespeichert: true };
	},
	favorit: async ({ request, params }) => {
		const fd = await request.formData();
		firmaAktualisieren(id(params), { favorit: feld(fd, 'favorit') === '1' });
	},
	kontakt: async ({ request, params }) => {
		const form = await leseFormular(request, kontaktSchema);
		if (!form.ok)
			return fail(400, { kontaktFehler: Object.values(form.antwort.data.fehler).join(' ') });
		const { id: kontaktId, ...daten } = form.daten;
		try {
			kontaktSpeichern(id(params), daten, kontaktId ?? undefined);
		} catch (e) {
			return fail(400, { kontaktFehler: (e as Error).message });
		}
		return { kontaktGespeichert: true };
	},
	kontaktLoeschen: async ({ request, params }) => {
		const fd = await request.formData();
		kontaktLoeschen(id(params), Number(feld(fd, 'id')));
	},
	loeschen: ({ params }) => {
		firmaLoeschen(id(params));
		redirect(303, '/firmen');
	},
	...notizAktionen((p) => ({ firmaId: Number(p.id) }))
};
