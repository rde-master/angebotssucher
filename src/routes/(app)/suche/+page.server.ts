import { SUCH_TYPEN, suchen } from '#lib/server/services/suche.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 200);
	const treffer = q ? suchen(q) : [];
	const gruppen = SUCH_TYPEN.map((t) => ({
		...t,
		treffer: treffer.filter((x) => x.typ === t.typ)
	})).filter((g) => g.treffer.length > 0);
	return { q, anzahl: treffer.length, gruppen };
};
