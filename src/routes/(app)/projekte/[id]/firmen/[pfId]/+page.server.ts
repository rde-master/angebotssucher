import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { f, feld, leseFormular } from '#lib/server/form.js';
import { ladeNotizen, notizAktionen } from '#lib/server/notiz-aktionen.js';
import { projektFirmaAus } from '#lib/server/routen.js';
import { htmlZuText } from '#lib/server/mail/html.js';
import { erneutAnAdresse } from '#lib/server/mail/versand.js';
import { aktivitaeten } from '#lib/server/services/aktivitaet.js';
import {
	angebotAktuellSetzen,
	angebotHolen,
	angebotLoeschen,
	angeboteDerFirma
} from '#lib/server/services/angebote.js';
import { mailVerlauf } from '#lib/server/services/mails.js';
import { anredeFuer, firmaHolen, kontakteDerFirma } from '#lib/server/services/firmen.js';
import {
	erinnerungSetzen,
	firmaEntfernen,
	projektFirmaGewerkSetzen,
	projektHolen,
	rueckfrageSetzen,
	statusSetzen,
	unzustellbarAufheben
} from '#lib/server/services/projekte.js';
import { gewerkeListe, statusListe } from '#lib/server/services/stammdaten.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
	const pf = projektFirmaAus(params);
	const kontakte = kontakteDerFirma(pf.firmaId);
	return {
		pf,
		projekt: projektHolen(pf.projektId)!,
		firma: firmaHolen(pf.firmaId)!,
		kontakte,
		anrede: anredeFuer(kontakte[0]),
		status: statusListe(),
		gewerke: gewerkeListe(),
		notizen: ladeNotizen({ projektFirmaId: pf.id }),
		firmenNotizen: ladeNotizen({ firmaId: pf.firmaId }),
		aktivitaeten: aktivitaeten({ projektFirmaId: pf.id }, 50),
		verlauf: mailVerlauf(pf.id).map((m) => ({
			id: m.id,
			richtung: m.richtung,
			von: m.von,
			vonName: m.vonName,
			an: m.an,
			betreff: m.betreff,
			datum: m.datum,
			art: m.art,
			versandStatus: m.versandStatus,
			fehler: m.fehler,
			automatisch: m.automatisch,
			rueckkehrAm: m.rueckkehrAm,
			unzustellbar: m.unzustellbar,
			gelesen: m.gelesen,
			notizen: m.notizen,
			anhaenge: m.anhaenge
				.filter((a) => !a.inline)
				.map((a) => ({ id: a.id, name: a.name, mime: a.mime, groesse: a.groesse })),
			vorschau: (m.text ?? htmlZuText(m.html ?? '')).replace(/\s+/g, ' ').trim().slice(0, 220)
		})),
		angebote: angeboteDerFirma(pf.id),
		gesendet: url.searchParams.has('gesendet')
	};
};

export const actions: Actions = {
	status: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const fd = await request.formData();
		statusSetzen(pf.id, Number(feld(fd, 'statusId')));
	},
	gewerk: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const fd = await request.formData();
		const g = Number(feld(fd, 'gewerkId'));
		projektFirmaGewerkSetzen(pf.id, g > 0 ? g : null);
	},
	erinnerung: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const form = await leseFormular(request, z.object({ erinnerungAm: f.optionalDatum() }));
		if (!form.ok) return form.antwort;
		erinnerungSetzen(pf.id, form.daten.erinnerungAm);
		return { erinnerungOk: true };
	},
	rueckfrage: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const fd = await request.formData();
		rueckfrageSetzen(pf.id, feld(fd, 'offen') === '1');
	},
	angebotAktuell: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const id = Number(feld(await request.formData(), 'angebotId'));
		if (angebotHolen(id)?.projektFirmaId === pf.id) angebotAktuellSetzen(id);
	},
	angebotLoeschen: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const id = Number(feld(await request.formData(), 'angebotId'));
		if (angebotHolen(id)?.projektFirmaId === pf.id) angebotLoeschen(id);
	},
	erneutSenden: async ({ request, params }) => {
		const pf = projektFirmaAus(params);
		const fd = await request.formData();
		const mailId = Number(feld(fd, 'mailId'));
		const an = feld(fd, 'an')
			.split(/[,;\s]+/)
			.map((a) => a.trim().toLowerCase())
			.filter((a) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a));
		if (an.length === 0) return fail(400, { fehler: 'Bitte eine gültige Adresse angeben.' });
		if (!mailVerlauf(pf.id).some((m) => m.id === mailId && m.richtung === 'aus')) {
			return fail(400, { fehler: 'Mail nicht gefunden.' });
		}
		try {
			erneutAnAdresse(mailId, an);
		} catch (e) {
			return fail(400, { fehler: (e as Error).message });
		}
		return { erneutOk: true };
	},
	unzustellbarEntfernen: ({ params }) => {
		const pf = projektFirmaAus(params);
		unzustellbarAufheben(pf.id);
	},
	entfernen: ({ params }) => {
		const pf = projektFirmaAus(params);
		firmaEntfernen(pf.id);
		redirect(303, `/projekte/${pf.projektId}`);
	},
	...notizAktionen((p) => ({ projektFirmaId: Number(p.pfId) }))
};
