import { error, fail, redirect } from '@sveltejs/kit';
import { feld, leseFormular } from '#lib/server/form.js';
import { mailIgnorieren, mailZuordnen, zuordnungsVorschlag } from '#lib/server/mail/empfang.js';
import { ladeNotizen, notizAktionen } from '#lib/server/notiz-aktionen.js';
import { angebotSchema } from '#lib/server/schemas.js';
import {
	angebotAnlegen,
	angeboteDerFirma,
	kriterienAusFormular
} from '#lib/server/services/angebote.js';
import { getEinstellung } from '#lib/server/services/einstellungen.js';
import {
	mailGelesen,
	mailHolen,
	mitEingebettetenBildern,
	zuordnungsZiele
} from '#lib/server/services/mails.js';
import { projektFirmaHolen, rueckfrageSetzen } from '#lib/server/services/projekte.js';
import type { Actions, PageServerLoad } from './$types';

function mailAus(params: { id: string }) {
	const m = mailHolen(Number(params.id));
	if (!m) error(404, 'Mail nicht gefunden');
	return m;
}

export const load: PageServerLoad = ({ params }) => {
	const m = mailAus(params);
	if (m.richtung === 'ein' && !m.gelesen) mailGelesen(m.id);
	const pf = m.projektFirmaId ? projektFirmaHolen(m.projektFirmaId) : null;
	const angebote = pf ? angeboteDerFirma(pf.id) : [];
	return {
		mail: {
			...m,
			html: mitEingebettetenBildern(m.html ?? '', m.anhaenge),
			anhaenge: m.anhaenge.filter((a) => !a.inline)
		},
		pf,
		angeboteDateiIds: angebote.flatMap((a) => a.dateien.map((d) => d.id)),
		notizen: ladeNotizen({ mailId: m.id }),
		externeBilder: getEinstellung('mail.externeBilderErlauben'),
		kriterien: getEinstellung('angebot.kriterien'),
		ziele: m.richtung === 'ein' ? zuordnungsZiele() : [],
		vorschlag: m.richtung === 'ein' && !pf ? zuordnungsVorschlag(m) : null
	};
};

export const actions: Actions = {
	rueckfrage: async ({ request, params }) => {
		const m = mailAus(params);
		if (!m.projektFirmaId) return fail(400, { fehler: 'Die Mail ist keiner Firma zugeordnet.' });
		const fd = await request.formData();
		rueckfrageSetzen(m.projektFirmaId, feld(fd, 'offen') === '1', m.id);
	},
	angebot: async ({ request, params }) => {
		const m = mailAus(params);
		if (!m.projektFirmaId) return fail(400, { fehler: 'Die Mail ist keiner Firma zugeordnet.' });
		const form = await leseFormular(request, angebotSchema);
		if (!form.ok) return form.antwort;
		const dateiId = feld(form.fd, 'dateiId');
		if (!m.anhaenge.some((a) => a.id === dateiId)) {
			return fail(400, { fehler: 'Anhang nicht gefunden.' });
		}
		const d = form.daten;
		angebotAnlegen(
			m.projektFirmaId,
			{
				bezeichnung: d.bezeichnung,
				bruttoCent: d.brutto,
				nettoCent: d.netto,
				mwstCent: d.mwst,
				gueltigBis: d.gueltigBis,
				datum: d.datum ?? m.datum.slice(0, 10),
				kriterien: kriterienAusFormular(form.fd)
			},
			{ dateiIds: [dateiId], mailId: m.id, statusSetzen: d.statusSetzen }
		);
		return { angebotOk: true };
	},
	zuordnen: async ({ request, params }) => {
		const m = mailAus(params);
		const fd = await request.formData();
		const pfId = Number(feld(fd, 'projektFirmaId'));
		try {
			mailZuordnen(m.id, pfId, { absenderAlsKontakt: feld(fd, 'kontakt') === 'on' });
		} catch (e) {
			return fail(400, { fehler: (e as Error).message });
		}
		return { zugeordnet: true };
	},
	ignorieren: ({ params }) => {
		const m = mailAus(params);
		mailIgnorieren(m.id);
		redirect(303, '/eingang');
	},
	ungelesen: ({ params }) => {
		const m = mailAus(params);
		mailGelesen(m.id, false);
		redirect(
			303,
			m.projektFirmaId ? `/projekte/${m.projektId}/firmen/${m.projektFirmaId}` : '/eingang'
		);
	},
	...notizAktionen((p) => {
		const m = mailAus(p as { id: string });
		return { mailId: m.id, projektId: m.projektId, projektFirmaId: m.projektFirmaId };
	})
};
