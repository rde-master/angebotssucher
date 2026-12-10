import { heute } from '#lib/format.js';
import { aktivitaeten } from '#lib/server/services/aktivitaet.js';
import { faelligeAufgaben } from '#lib/server/services/aufgaben.js';
import {
	ablaufendeAngebote,
	erinnerungenFaellig,
	nachfassenFaellig,
	offeneRueckfragen,
	unzustellbare
} from '#lib/server/services/hinweise.js';
import { anzahlEingang } from '#lib/server/services/mails.js';
import { projekteListe } from '#lib/server/services/projekte.js';
import { anstehendeTermine, terminArtLabel } from '#lib/server/services/termine.js';
import type { PageServerLoad } from './$types';

const pfKurz = (f: { id: number; projektId: number; firmaName: string; projektTitel: string }) => ({
	id: f.id,
	projektId: f.projektId,
	firmaName: f.firmaName,
	projektTitel: f.projektTitel
});

export const load: PageServerLoad = () => {
	const tag = heute();
	const jetzt = new Date();
	const lokalJetzt = `${tag}T${String(jetzt.getHours()).padStart(2, '0')}:${String(jetzt.getMinutes()).padStart(2, '0')}`;
	return {
		projekte: projekteListe({ status: 'aktiv' }),
		eingang: anzahlEingang(),
		rueckfragen: offeneRueckfragen().map(pfKurz),
		unzustellbar: unzustellbare().map((f) => ({ ...pfKurz(f), grund: f.unzustellbar!.grund })),
		erinnerungen: erinnerungenFaellig(undefined, tag).map((f) => ({
			...pfKurz(f),
			erinnerungAm: f.erinnerungAm!
		})),
		nachfassen: nachfassenFaellig().map((f) => ({ ...pfKurz(f), tage: f.tage })),
		aufgaben: faelligeAufgaben(tag),
		ablauf: ablaufendeAngebote().map((a) => ({
			...pfKurz(a.pf),
			gueltigBis: a.gueltigBis,
			bruttoCent: a.bruttoCent
		})),
		termine: anstehendeTermine({ ab: lokalJetzt, limit: 8 }).map((t) => ({
			...pfKurz(t.pf),
			art: terminArtLabel(t.art),
			beginn: t.beginn,
			ort: t.ort,
			terminId: t.id
		})),
		aktivitaeten: aktivitaeten({}, 15)
	};
};
