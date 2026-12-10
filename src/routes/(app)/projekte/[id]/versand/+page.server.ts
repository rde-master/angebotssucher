import { fail, redirect } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import {
	inWarteschlange,
	mitSignatur,
	personalisieren,
	testversand,
	type MailArt
} from '#lib/server/mail/versand.js';
import { platzhalterWerte, eigeneWerte } from '#lib/server/mail/werte.js';
import { beispielWerte } from '#lib/platzhalter.js';
import { projektIdAus } from '#lib/server/routen.js';
import { dateiAusUpload, dateiHolen } from '#lib/server/services/dateien.js';
import { getEinstellung } from '#lib/server/services/einstellungen.js';
import { entwurfHolen, entwurfLoeschen, entwurfSpeichern } from '#lib/server/services/entwuerfe.js';
import { kontakteDerFirma } from '#lib/server/services/firmen.js';
import {
	projektAnhaenge,
	projektAnhangHinzufuegen,
	projektFirmen,
	projektHolen
} from '#lib/server/services/projekte.js';
import { textbausteine, vorlageAnhaenge, vorlagenListe } from '#lib/server/services/vorlagen.js';
import { mailKonto, smtpKonfiguriert } from '#lib/server/mail/konto.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
	const projektId = projektIdAus(params);
	const firmen = projektFirmen(projektId).map((pf) => ({
		...pf,
		kontakte: kontakteDerFirma(pf.firmaId)
			.filter((k) => k.email)
			.map((k) => ({
				id: k.id,
				email: k.email!,
				hauptkontakt: k.hauptkontakt,
				name: [k.vorname, k.nachname].filter(Boolean).join(' ')
			})),
		werte: platzhalterWerte(pf.id)
	}));
	const vorlagen = vorlagenListe().map((v) => ({
		...v,
		anhangIds: vorlageAnhaenge(v.id).map((a) => a.id)
	}));
	const entwurf = Number(url.searchParams.get('entwurf'))
		? entwurfHolen(Number(url.searchParams.get('entwurf')))
		: null;
	const vorauswahl = (url.searchParams.get('firmen') ?? '')
		.split(',')
		.map(Number)
		.filter((n) => n > 0);
	const typ = url.searchParams.get('typ');
	// Vorlage: aus Entwurf, URL oder erste passende
	const vorlageId =
		entwurf?.vorlageId ??
		(Number(url.searchParams.get('vorlage')) ||
			vorlagen.find((v) => v.typ === (typ ?? 'anfrage'))?.id ||
			vorlagen[0]?.id ||
			null);
	const vorlagenAnhaenge = vorlagen.flatMap((v) => vorlageAnhaenge(v.id));
	return {
		projekt: projektHolen(projektId)!,
		firmen,
		vorlagen,
		vorlageId,
		vorauswahl: entwurf?.projektFirmaIds.length
			? entwurf.projektFirmaIds
			: vorauswahl.length
				? vorauswahl
				: firmen
						.filter((f) => f.statusRolle === 'vorgemerkt' && f.kontakte.length)
						.map((f) => f.id),
		entwurf,
		anhaenge: [
			...projektAnhaenge(projektId).map((a) => ({ ...a, quelle: 'projekt' as const })),
			...vorlagenAnhaenge
				.filter((a, i, arr) => arr.findIndex((x) => x.id === a.id) === i)
				.map((a) => ({ ...a, erstelltAm: '', quelle: 'vorlage' as const })),
			...(entwurf?.anhangIds ?? [])
				.map((id) => dateiHolen(id))
				.filter((d) => d !== null)
				.map((d) => ({
					id: d.id,
					name: d.name,
					mime: d.mime,
					groesse: d.groesse,
					erstelltAm: '',
					quelle: 'extra' as const
				}))
		].filter((a, i, arr) => arr.findIndex((x) => x.id === a.id) === i),
		signatur: getEinstellung('signatur.html'),
		maxAnhangMB: getEinstellung('mail.maxAnhangMB'),
		pauseSekunden: getEinstellung('mail.versandPauseSekunden'),
		textbausteine: textbausteine(),
		beispiel: eigeneWerte(beispielWerte()),
		postfachBereit: smtpKonfiguriert(mailKonto())
	};
};

type Eingabe = {
	pfIds: number[];
	empfaenger: Record<number, string[]>;
	betreff: string;
	html: string;
	signatur: boolean;
	anhangIds: string[];
	vorlageId: number | null;
	art: MailArt;
	entwurfId: number | null;
};

function lese(fd: FormData): Eingabe {
	const pfIds = fd
		.getAll('pf[]')
		.map(Number)
		.filter((n) => n > 0);
	const empfaenger: Record<number, string[]> = {};
	for (const id of pfIds) {
		empfaenger[id] = fd
			.getAll(`an_${id}[]`)
			.filter((v): v is string => typeof v === 'string' && v.includes('@'))
			.map((v) => v.trim().toLowerCase());
	}
	const art = feld(fd, 'art') as MailArt;
	return {
		pfIds,
		empfaenger,
		betreff: feld(fd, 'betreff').trim(),
		html: feld(fd, 'html'),
		signatur: feld(fd, 'signatur') === 'on',
		anhangIds: fd
			.getAll('anhang[]')
			.filter((v): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v)),
		vorlageId: Number(feld(fd, 'vorlageId')) || null,
		art: ['anfrage', 'nachfassen', 'absage', 'auftrag', 'sonstiges'].includes(art)
			? art
			: 'sonstiges',
		entwurfId: Number(feld(fd, 'entwurfId')) || null
	};
}

export const actions: Actions = {
	senden: async ({ request, params }) => {
		const projektId = projektIdAus(params);
		const e = lese(await request.formData());
		if (e.pfIds.length === 0)
			return fail(400, { fehler: 'Bitte mindestens eine Firma auswählen.' });
		if (!e.betreff) return fail(400, { fehler: 'Der Betreff fehlt.' });
		const ohne = e.pfIds.filter((id) => e.empfaenger[id].length === 0);
		if (ohne.length)
			return fail(400, { fehler: 'Für mindestens eine Firma ist kein Empfänger ausgewählt.' });
		const inhalt = mitSignatur(e.html, e.signatur);
		let gruppe: string;
		try {
			gruppe = inWarteschlange(
				e.pfIds.map((pfId) => {
					const p = personalisieren(e.betreff, inhalt, platzhalterWerte(pfId));
					return {
						projektFirmaId: pfId,
						an: e.empfaenger[pfId],
						betreff: p.betreff,
						html: p.html,
						anhangIds: e.anhangIds,
						art: e.art
					};
				})
			);
		} catch (err) {
			return fail(400, { fehler: (err as Error).message });
		}
		if (e.entwurfId) entwurfLoeschen(e.entwurfId);
		redirect(303, `/projekte/${projektId}?versand=${gruppe}`);
	},
	testversand: async ({ request }) => {
		const e = lese(await request.formData());
		const werte = e.pfIds[0] ? platzhalterWerte(e.pfIds[0]) : eigeneWerte(beispielWerte());
		const p = personalisieren(
			e.betreff || '(ohne Betreff)',
			mitSignatur(e.html, e.signatur),
			werte
		);
		try {
			const an = await testversand(p.betreff, p.html, e.anhangIds);
			return {
				meldung: `Testmail an ${an} gesendet (mit den Daten von ${e.pfIds[0] ? werte.firma : 'Beispieldaten'}).`
			};
		} catch (err) {
			return fail(400, { fehler: `Testversand fehlgeschlagen: ${(err as Error).message}` });
		}
	},
	entwurf: async ({ request, params }) => {
		const projektId = projektIdAus(params);
		const e = lese(await request.formData());
		const id = entwurfSpeichern(
			{
				art: 'versand',
				projektId,
				projektFirmaIds: e.pfIds,
				antwortAufMailId: null,
				vorlageId: e.vorlageId,
				betreff: e.betreff,
				html: e.html,
				anhangIds: e.anhangIds,
				empfaenger: e.empfaenger
			},
			e.entwurfId
		);
		return { entwurfId: id, gespeichertUm: new Date().toISOString() };
	},
	anhangHochladen: async ({ request, params }) => {
		const projektId = projektIdAus(params);
		const fd = await request.formData();
		try {
			for (const file of fd
				.getAll('dateien')
				.filter((v): v is File => v instanceof File && v.size > 0)) {
				projektAnhangHinzufuegen(projektId, (await dateiAusUpload(file)).id);
			}
		} catch (err) {
			return fail(400, { fehler: (err as Error).message });
		}
		return { hochgeladen: true };
	}
};
