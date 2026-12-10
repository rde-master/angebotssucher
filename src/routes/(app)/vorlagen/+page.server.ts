import { redirect } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import {
	VORLAGEN_TYP_LABEL,
	vorlageAnlegen,
	vorlageDuplizieren,
	vorlagenListe,
	type VorlagenTyp
} from '#lib/server/services/vorlagen.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	vorlagen: vorlagenListe(),
	typen: VORLAGEN_TYP_LABEL
});

export const actions: Actions = {
	anlegen: async ({ request }) => {
		const fd = await request.formData();
		const typ = (feld(fd, 'typ') || 'anfrage') as VorlagenTyp;
		const v = vorlageAnlegen({
			name: feld(fd, 'name') || 'Neue Vorlage',
			typ,
			betreff: typ === 'anfrage' ? 'Anfrage: {{projekt}}' : '',
			html:
				typ === 'anfrage'
					? '<p>{{anrede}},</p><p>für unser Vorhaben „{{projekt}}“ ({{projekt_adresse}}) bitten wir Sie um ein Angebot für folgende Leistungen:</p><p></p><p>Über eine Rückmeldung bis zum {{frist}} würden wir uns freuen.</p><p>Mit freundlichen Grüßen<br>{{mein_name}}</p>'
					: '<p>{{anrede}},</p><p></p><p>Mit freundlichen Grüßen<br>{{mein_name}}</p>',
			signatur: true
		});
		redirect(303, `/vorlagen/${v.id}`);
	},
	duplizieren: async ({ request }) => {
		const v = vorlageDuplizieren(Number(feld(await request.formData(), 'id')));
		redirect(303, `/vorlagen/${v.id}`);
	}
};
