import { fail } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import { basisUrl } from '#lib/server/basis-url.js';
import { ROUTEN } from '#lib/server/api/rest.js';
import {
	TOKEN_TYPEN,
	tokenErzeugen,
	tokenListe,
	tokenWiderrufen,
	type TokenTyp
} from '#lib/server/services/tokens.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	tokens: tokenListe(),
	typen: TOKEN_TYPEN,
	basis: basisUrl() ?? url.origin,
	routen: ROUTEN.map((r) => ({
		methode: r.methode,
		pfad: r.pfad,
		tag: r.tag,
		zusammenfassung: r.zusammenfassung,
		beschreibung: r.beschreibung ?? null,
		parameter: r.query ? Object.keys(r.query.shape) : [],
		body: r.body ? Object.keys(r.body.shape) : [],
		typen: r.typen
	}))
});

export const actions: Actions = {
	erzeugen: async ({ request }) => {
		const fd = await request.formData();
		const name = feld(fd, 'name').trim();
		const typ = feld(fd, 'typ') as TokenTyp;
		if (!name) return fail(400, { fehler: 'Bitte einen Namen angeben.' });
		if (!TOKEN_TYPEN.some((t) => t.typ === typ)) return fail(400, { fehler: 'Unbekannter Typ.' });
		// Der Klartext steht nur in dieser Antwort und wird nirgends gespeichert oder geloggt
		const { token, eintrag } = tokenErzeugen(name, typ);
		return { neu: { token, typ: eintrag.typ, name: eintrag.name } };
	},
	widerrufen: async ({ request }) => {
		const fd = await request.formData();
		tokenWiderrufen(Number(feld(fd, 'id')));
		return { widerrufen: true };
	}
};
