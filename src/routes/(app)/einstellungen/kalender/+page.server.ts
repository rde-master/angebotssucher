import { basisUrl } from '#lib/server/basis-url.js';
import {
	kalenderAbschalten,
	kalenderAktiv,
	kalenderTokenErzeugen
} from '#lib/server/services/kalender.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ aktiv: kalenderAktiv() });

export const actions: Actions = {
	erzeugen: ({ url }) => {
		const token = kalenderTokenErzeugen();
		const basis = basisUrl() ?? url.origin;
		// Die Adresse enthält das Geheimnis: nur in dieser einen Antwort, nie gespeichert oder geloggt
		return { feedUrl: `${basis}/kalender/${token}.ics` };
	},
	abschalten: () => {
		kalenderAbschalten();
		return { abgeschaltet: true };
	}
};
