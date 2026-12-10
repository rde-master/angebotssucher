import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { beispielWerte } from '#lib/platzhalter.js';
import { f, feld, leseFormular } from '#lib/server/form.js';
import {
	anhangGroesse,
	mitSignatur,
	personalisieren,
	testversand
} from '#lib/server/mail/versand.js';
import { eigeneWerte } from '#lib/server/mail/werte.js';
import { dateiAusUpload } from '#lib/server/services/dateien.js';
import { getEinstellung } from '#lib/server/services/einstellungen.js';
import {
	textbausteine,
	VORLAGEN_TYP_LABEL,
	vorlageAktualisieren,
	vorlageAnhaenge,
	vorlageAnhangEntfernen,
	vorlageAnhangHinzufuegen,
	vorlageHolen,
	vorlageLoeschen
} from '#lib/server/services/vorlagen.js';
import { VORLAGEN_TYPEN } from '#lib/server/db/schema.js';
import type { Actions, PageServerLoad } from './$types';

function id(params: { id: string }) {
	const n = Number(params.id);
	if (!Number.isInteger(n) || !vorlageHolen(n)) error(404, 'Vorlage nicht gefunden');
	return n;
}

const schema = z.object({
	name: f.pflicht('Der Name', 200),
	typ: z.enum(VORLAGEN_TYPEN),
	betreff: f.text(500),
	html: f.text(200_000),
	signatur: f.checkbox()
});

export const load: PageServerLoad = ({ params }) => {
	const vorlageId = id(params);
	const anhaenge = vorlageAnhaenge(vorlageId);
	return {
		vorlage: vorlageHolen(vorlageId)!,
		anhaenge,
		anhangGroesse: anhangGroesse(anhaenge.map((a) => a.id)),
		maxAnhangMB: getEinstellung('mail.maxAnhangMB'),
		typen: VORLAGEN_TYP_LABEL,
		signatur: getEinstellung('signatur.html'),
		beispiel: eigeneWerte(beispielWerte()),
		textbausteine: textbausteine()
	};
};

export const actions: Actions = {
	speichern: async ({ request, params }) => {
		const form = await leseFormular(request, schema);
		if (!form.ok) return form.antwort;
		const unbekannt = vorlageAktualisieren(id(params), form.daten);
		return { gespeichert: true, unbekannt };
	},
	testversand: async ({ request, params }) => {
		const vorlageId = id(params);
		const form = await leseFormular(request, schema);
		if (!form.ok) return form.antwort;
		const p = personalisieren(
			form.daten.betreff,
			mitSignatur(form.daten.html, form.daten.signatur),
			eigeneWerte(beispielWerte())
		);
		try {
			const an = await testversand(
				p.betreff,
				p.html,
				vorlageAnhaenge(vorlageId).map((a) => a.id)
			);
			return { testOk: `Testmail an ${an} gesendet.` };
		} catch (e) {
			return fail(400, { testFehler: (e as Error).message });
		}
	},
	anhangHochladen: async ({ request, params }) => {
		const vorlageId = id(params);
		const fd = await request.formData();
		try {
			for (const file of fd
				.getAll('dateien')
				.filter((v): v is File => v instanceof File && v.size > 0)) {
				vorlageAnhangHinzufuegen(vorlageId, (await dateiAusUpload(file)).id);
			}
		} catch (e) {
			return fail(400, { anhangFehler: (e as Error).message });
		}
	},
	anhangEntfernen: async ({ request, params }) => {
		vorlageAnhangEntfernen(id(params), feld(await request.formData(), 'dateiId'));
	},
	loeschen: ({ params }) => {
		vorlageLoeschen(id(params));
		redirect(303, '/vorlagen');
	}
};
