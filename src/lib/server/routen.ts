import { error } from '@sveltejs/kit';
import { projektFirmaHolen, projektHolen } from './services/projekte';

export function projektIdAus(params: { id: string }): number {
	const n = Number(params.id);
	if (!Number.isInteger(n) || !projektHolen(n)) error(404, 'Projekt nicht gefunden');
	return n;
}

/** Firma im Projekt aus den Routenparametern; prüft, dass sie zum Projekt gehört. */
export function projektFirmaAus(params: { id: string; pfId: string }) {
	const projektId = projektIdAus(params);
	const pf = projektFirmaHolen(Number(params.pfId));
	if (!pf || pf.projektId !== projektId) error(404, 'Firma im Projekt nicht gefunden');
	return pf;
}
