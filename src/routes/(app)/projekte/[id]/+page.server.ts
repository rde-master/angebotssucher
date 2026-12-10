import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { f, feld, leseFormular } from '#lib/server/form.js';
import { renderMarkdown } from '#lib/server/markdown.js';
import { projektIdAus } from '#lib/server/routen.js';
import { ladeNotizen, notizAktionen } from '#lib/server/notiz-aktionen.js';
import { aktivitaeten } from '#lib/server/services/aktivitaet.js';
import {
	aufgabeAnlegen,
	aufgabeErledigt,
	aufgabeLoeschen,
	aufgabenDesProjekts
} from '#lib/server/services/aufgaben.js';
import { dateiAusUpload } from '#lib/server/services/dateien.js';
import { firmenListe } from '#lib/server/services/firmen.js';
import { ungeleseneJeFirma } from '#lib/server/services/mails.js';
import {
	firmaEntfernen,
	firmaHinzufuegen,
	projektAnhaenge,
	projektAnhangEntfernen,
	projektAnhangHinzufuegen,
	projektBudgets,
	projektFirmen,
	projektHolen,
	projektStatusSetzen,
	statusSetzen,
	type ProjektStatus
} from '#lib/server/services/projekte.js';
import { gewerkeListe, statusListe } from '#lib/server/services/stammdaten.js';
import { entwuerfe, entwurfLoeschen } from '#lib/server/services/entwuerfe.js';
import { erneutSenden, versandAbbrechen, warteschlange } from '#lib/server/mail/versand.js';
import { heute } from '#lib/format.js';
import { getEinstellung } from '#lib/server/services/einstellungen.js';
import {
	ablaufendeAngebote,
	erinnerungenAlle,
	nachfassenFaellig
} from '#lib/server/services/hinweise.js';
import { preisvergleich } from '#lib/server/services/preisvergleich.js';
import { anstehendeTermine, terminArtLabel } from '#lib/server/services/termine.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const projektId = projektIdAus(params);
	const projekt = projektHolen(projektId)!;
	const ungelesen = ungeleseneJeFirma(projektId);
	return {
		projekt,
		beschreibungHtml: projekt.beschreibung ? renderMarkdown(projekt.beschreibung) : '',
		firmen: projektFirmen(projektId).map((pf) => ({ ...pf, neueMails: ungelesen.get(pf.id) ?? 0 })),
		status: statusListe(),
		gewerke: gewerkeListe(),
		budgets: projektBudgets(projektId),
		aufgaben: aufgabenDesProjekts(projektId),
		notizen: ladeNotizen({ projektId }),
		anhaenge: projektAnhaenge(projektId),
		aktivitaeten: aktivitaeten({ projektId }, 40),
		warteschlange: warteschlange(projektId),
		vergleich: preisvergleich(projektId),
		termine: anstehendeTermine({ projektId, ab: `${heute()}T00:00`, limit: 10 }).map((t) => ({
			id: t.id,
			art: terminArtLabel(t.art),
			beginn: t.beginn,
			ort: t.ort,
			pfId: t.pf.id,
			firmaName: t.pf.firmaName
		})),
		hinweise: {
			nachfassen: nachfassenFaellig(projektId).map((f) => ({
				id: f.id,
				firmaName: f.firmaName,
				tage: f.tage
			})),
			erinnerungen: erinnerungenAlle(projektId).map((f) => ({
				id: f.id,
				firmaName: f.firmaName,
				erinnerungAm: f.erinnerungAm!
			})),
			ablauf: ablaufendeAngebote(projektId).map((a) => ({
				pfId: a.pf.id,
				firmaName: a.pf.firmaName,
				gueltigBis: a.gueltigBis,
				bruttoCent: a.bruttoCent
			})),
			nachfassTage: getEinstellung('erinnerung.nachfassenTage')
		},
		entwuerfe: entwuerfe(projektId),
		alleFirmen: firmenListe().map((x) => ({
			id: x.id,
			name: x.name,
			favorit: x.favorit,
			bewertung: x.bewertung,
			gewerke: x.gewerke,
			hatEmail: !!x.hauptkontakt?.email
		}))
	};
};

export const actions: Actions = {
	firmenHinzufuegen: async ({ request, params }) => {
		const projektId = projektIdAus(params);
		const fd = await request.formData();
		const ids = fd
			.getAll('firma[]')
			.map((v) => Number(v))
			.filter((n) => Number.isInteger(n) && n > 0);
		if (ids.length === 0) return fail(400, { fehler: 'Bitte mindestens eine Firma auswählen.' });
		for (const firmaId of ids) {
			const g = Number(feld(fd, `gewerk_${firmaId}`));
			firmaHinzufuegen(projektId, firmaId, g > 0 ? g : null);
		}
		return { hinzugefuegt: ids.length };
	},
	status: async ({ request, params }) => {
		projektIdAus(params);
		const fd = await request.formData();
		statusSetzen(Number(feld(fd, 'projektFirmaId')), Number(feld(fd, 'statusId')));
	},
	entfernen: async ({ request }) => {
		const fd = await request.formData();
		firmaEntfernen(Number(feld(fd, 'projektFirmaId')));
	},
	projektStatus: async ({ request, params }) => {
		const fd = await request.formData();
		const s = feld(fd, 'status') as ProjektStatus;
		if (['aktiv', 'abgeschlossen', 'archiviert'].includes(s))
			projektStatusSetzen(projektIdAus(params), s);
	},
	aufgabeAnlegen: async ({ request, params }) => {
		const form = await leseFormular(
			request,
			z.object({ text: f.pflicht('Die Aufgabe', 500), faelligAm: f.optionalDatum() })
		);
		if (!form.ok) return form.antwort;
		aufgabeAnlegen(projektIdAus(params), form.daten.text, form.daten.faelligAm);
		return { aufgabeOk: true };
	},
	aufgabeErledigt: async ({ request }) => {
		const fd = await request.formData();
		aufgabeErledigt(Number(feld(fd, 'id')), feld(fd, 'erledigt') === '1');
	},
	aufgabeLoeschen: async ({ request }) => {
		const fd = await request.formData();
		aufgabeLoeschen(Number(feld(fd, 'id')));
	},
	anhangHochladen: async ({ request, params }) => {
		const projektId = projektIdAus(params);
		const fd = await request.formData();
		const dateien = fd.getAll('dateien').filter((v): v is File => v instanceof File && v.size > 0);
		try {
			for (const file of dateien)
				projektAnhangHinzufuegen(projektId, (await dateiAusUpload(file)).id);
		} catch (e) {
			return fail(400, { anhangFehler: (e as Error).message });
		}
		return { anhangOk: true };
	},
	anhangEntfernen: async ({ request, params }) => {
		const fd = await request.formData();
		projektAnhangEntfernen(projektIdAus(params), feld(fd, 'dateiId'));
	},
	erneutSenden: async ({ request }) => {
		erneutSenden(Number(feld(await request.formData(), 'mailId')));
	},
	versandAbbrechen: async ({ request }) => {
		versandAbbrechen(Number(feld(await request.formData(), 'mailId')));
	},
	entwurfLoeschen: async ({ request }) => {
		entwurfLoeschen(Number(feld(await request.formData(), 'id')));
	},
	...notizAktionen((p) => ({ projektId: Number(p.id) }))
};
