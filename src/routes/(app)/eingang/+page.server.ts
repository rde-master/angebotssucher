import { fail } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import {
	abrufen,
	eingangOffen,
	mailIgnorieren,
	mailZuordnen,
	zuordnungsVorschlag
} from '#lib/server/mail/empfang.js';
import { imapKonfiguriert } from '#lib/server/mail/konto.js';
import { getEinstellung } from '#lib/server/services/einstellungen.js';
import { zuordnungsZiele } from '#lib/server/services/mails.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const ziele = zuordnungsZiele();
	return {
		mails: eingangOffen().map((m) => {
			// Vorschlag: Firma, auf deren Anfrage geantwortet wurde
			const ausHeadern = zuordnungsVorschlag(m);
			const vorschlag =
				(ausHeadern && ziele.some((z) => z.id === ausHeadern) ? ausHeadern : null) ??
				(m.firmaId ? (ziele.find((z) => z.firmaId === m.firmaId)?.id ?? null) : null);
			return {
				id: m.id,
				von: m.von,
				vonName: m.vonName,
				betreff: m.betreff,
				datum: m.datum,
				firmaId: m.firmaId,
				vorschau: (m.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 240),
				vorschlag
			};
		}),
		ziele,
		imapBereit: imapKonfiguriert(),
		letzterAbruf: getEinstellung('mail.letzterAbruf')
	};
};

export const actions: Actions = {
	zuordnen: async ({ request }) => {
		const fd = await request.formData();
		try {
			mailZuordnen(Number(feld(fd, 'mailId')), Number(feld(fd, 'projektFirmaId')), {
				absenderAlsKontakt: feld(fd, 'kontakt') === 'on'
			});
		} catch (e) {
			return fail(400, { fehler: (e as Error).message });
		}
		return { meldung: 'Mail zugeordnet.' };
	},
	ignorieren: async ({ request }) => {
		mailIgnorieren(Number(feld(await request.formData(), 'mailId')));
		return { meldung: 'Mail ignoriert.' };
	},
	abrufen: async () => {
		try {
			const r = await abrufen();
			if (r.uebersprungen)
				return fail(400, { fehler: 'Das Postfach ist noch nicht eingerichtet.' });
			return {
				meldung: r.neu
					? `${r.neu} neue Mail(s) übernommen${r.offen ? `, ${r.offen} zum Zuordnen` : ''}.`
					: 'Keine neuen Mails.'
			};
		} catch (e) {
			return fail(500, { fehler: `Abruf fehlgeschlagen: ${(e as Error).message}` });
		}
	}
};
