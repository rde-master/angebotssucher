import { basisUrl } from '#lib/server/basis-url.js';
import { widgetSkript } from '#lib/server/api/widget-skript.js';
import { tokenErzeugen, tokenListe } from '#lib/server/services/tokens.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	widgetTokens: tokenListe().filter((t) => t.typ === 'widget' && !t.widerrufenAm).length
});

export const actions: Actions = {
	erzeugen: ({ url }) => {
		const basis = basisUrl() ?? url.origin;
		const { token } = tokenErzeugen('iPhone-Widget', 'widget');
		// Das Skript enthält den Token im Klartext: nur in dieser Antwort
		return { skript: widgetSkript(basis, token), basis };
	}
};
