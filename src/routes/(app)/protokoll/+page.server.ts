import { BEREICHE, protokollEintraege, protokollLeeren } from '#lib/server/services/protokoll.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const bereich = url.searchParams.get('bereich');
	const stufe = url.searchParams.get('stufe');
	return { eintraege: protokollEintraege({ bereich, stufe }), bereiche: BEREICHE, bereich, stufe };
};

export const actions: Actions = {
	leeren: () => {
		protokollLeeren();
	}
};
