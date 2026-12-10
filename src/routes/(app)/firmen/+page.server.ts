import { firmenListe } from '#lib/server/services/firmen.js';
import { gewerkeListe } from '#lib/server/services/stammdaten.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const p = url.searchParams;
	const filter = {
		suche: p.get('q') ?? '',
		gewerkId: Number(p.get('gewerk')) || null,
		favorit: p.get('favorit') === '1',
		minBewertung: Number(p.get('bewertung')) || null
	};
	return { firmen: firmenListe(filter), gewerke: gewerkeListe(), filter };
};
