import { redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { f, feld, leseFormular } from '#lib/server/form.js';
import { ladeNotizen, notizAktionen } from '#lib/server/notiz-aktionen.js';
import { projektFirmaAus } from '#lib/server/routen.js';
import { aktivitaeten } from '#lib/server/services/aktivitaet.js';
import { anredeFuer, firmaHolen, kontakteDerFirma } from '#lib/server/services/firmen.js';
import {
	erinnerungSetzen,
	firmaEntfernen,
	projektFirmaGewerkSetzen,
	projektHolen,
	rueckfrageSetzen,
	statusSetzen
} from '#lib/server/services/projekte.js';
import { gewerkeListe, statusListe } from '#lib/server/services/stammdaten.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const pf = projektFirmaAus(params);
	const kontakte = kontakteDerFirma(pf.firmaId);
	return {
		pf,
		projekt: projektHolen(pf.projektId)!,
		firma: firmaHolen(pf.firmaId)!,
		kontakte,
		anrede: anredeFuer(kontakte[0]),
		status: statusListe(),
		gewerke: gewerkeListe(),
		notizen: ladeNotizen({ projektFirmaId: pf.id }),
		firmenNotizen: ladeNotizen({ firmaId: pf.firmaId }),
		aktivitaeten: aktivitaeten({ projektFirmaId: pf.id }, 50)
	};
};

export const actions: Actions = {
	status: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const fd = await request.formData();
		statusSetzen(pf.id, Number(feld(fd, 'statusId')));
	},
	gewerk: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const fd = await request.formData();
		const g = Number(feld(fd, 'gewerkId'));
		projektFirmaGewerkSetzen(pf.id, g > 0 ? g : null);
	},
	erinnerung: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const form = await leseFormular(request, z.object({ erinnerungAm: f.optionalDatum() }));
		if (!form.ok) return form.antwort;
		erinnerungSetzen(pf.id, form.daten.erinnerungAm);
		return { erinnerungOk: true };
	},
	rueckfrage: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const fd = await request.formData();
		rueckfrageSetzen(pf.id, feld(fd, 'offen') === '1');
	},
	entfernen: ({ params }) => {
		const pf = projektFirmaAus(params);
		firmaEntfernen(pf.id);
		redirect(303, `/projekte/${pf.projektId}`);
	},
	...notizAktionen((p) => ({ projektFirmaId: Number(p.pfId) }))
};
