import { projekteListe, type ProjektStatus } from '#lib/server/services/projekte.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const status = (url.searchParams.get('status') ?? 'aktiv') as ProjektStatus | 'alle';
	return { projekte: projekteListe({ status }), status };
};
