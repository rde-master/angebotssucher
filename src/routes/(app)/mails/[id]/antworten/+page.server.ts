import { error, fail, redirect } from '@sveltejs/kit';
import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '#lib/server/db/instance.js';
import { entwurf as entwurfTabelle } from '#lib/server/db/schema.js';
import { feld } from '#lib/server/form.js';
import { antwortBetreff } from '#lib/server/mail/erkennung.js';
import { bereinigeEditorHtml } from '#lib/server/mail/html.js';
import { mailKonto, smtpKonfiguriert } from '#lib/server/mail/konto.js';
import { antwortSenden, kontaktZuAdresse } from '#lib/server/mail/versand.js';
import { platzhalterWerte } from '#lib/server/mail/werte.js';
import { dateiAusUpload, dateiHolen } from '#lib/server/services/dateien.js';
import { getEinstellung } from '#lib/server/services/einstellungen.js';
import { entwurfHolen, entwurfLoeschen, entwurfSpeichern } from '#lib/server/services/entwuerfe.js';
import { mailHolen } from '#lib/server/services/mails.js';
import {
	projektAnhaenge,
	projektAnhangHinzufuegen,
	projektFirmaHolen
} from '#lib/server/services/projekte.js';
import { textbausteine, vorlagenListe } from '#lib/server/services/vorlagen.js';
import { datumZeit } from '#lib/format.js';
import type { Actions, PageServerLoad } from './$types';

function mailUndFirma(params: { id: string }) {
	const m = mailHolen(Number(params.id));
	if (!m) error(404, 'Mail nicht gefunden');
	if (!m.projektFirmaId) error(400, 'Die Mail ist keiner Firma im Projekt zugeordnet.');
	const pf = projektFirmaHolen(m.projektFirmaId);
	if (!pf) error(404, 'Firma im Projekt nicht gefunden');
	return { m, pf };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const load: PageServerLoad = ({ params, url }) => {
	const { m, pf } = mailUndFirma(params);
	const entwurfId = Number(url.searchParams.get('entwurf'));
	// Vorhandenen Entwurf zu dieser Mail weiterschreiben
	const entwurf =
		(entwurfId ? entwurfHolen(entwurfId) : null) ??
		getDb()
			.select()
			.from(entwurfTabelle)
			.where(and(eq(entwurfTabelle.art, 'antwort'), eq(entwurfTabelle.antwortAufMailId, m.id)))
			.orderBy(desc(entwurfTabelle.aktualisiertAm))
			.get() ??
		null;
	const absender = m.vonName ? `${m.vonName} <${m.von}>` : m.von;
	const zitat = `<p>Am ${esc(datumZeit(m.datum))} schrieb ${esc(absender)}:</p><blockquote>${bereinigeEditorHtml(m.html ?? '')}</blockquote>`;
	return {
		mail: { id: m.id, betreff: m.betreff, von: m.von, vonName: m.vonName, datum: m.datum },
		pf,
		entwurf,
		zitat,
		betreff: antwortBetreff(m.betreff),
		standardText: '<p>{{anrede}},</p><p></p><p>Mit freundlichen Grüßen<br>{{mein_name}}</p>',
		vorlagen: vorlagenListe(),
		textbausteine: textbausteine(),
		anhaenge: [
			...projektAnhaenge(pf.projektId),
			...(entwurf?.anhangIds ?? [])
				.map((id) => dateiHolen(id))
				.filter((d) => d !== null)
				.map((d) => ({ id: d.id, name: d.name, mime: d.mime, groesse: d.groesse, erstelltAm: '' }))
		].filter((a, i, arr) => arr.findIndex((x) => x.id === a.id) === i),
		werte: platzhalterWerte(pf.id, kontaktZuAdresse(m.firmaId, m.von)),
		signatur: getEinstellung('signatur.html'),
		postfachBereit: smtpKonfiguriert(mailKonto())
	};
};

function lese(fd: FormData) {
	return {
		an: feld(fd, 'an')
			.split(/[,;\s]+/)
			.map((a) => a.trim().toLowerCase())
			.filter((a) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a)),
		betreff: feld(fd, 'betreff').trim(),
		html: feld(fd, 'html'),
		signatur: feld(fd, 'signatur') === 'on',
		anhangIds: fd
			.getAll('anhang[]')
			.filter((v): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v)),
		vorlageId: Number(feld(fd, 'vorlageId')) || null,
		entwurfId: Number(feld(fd, 'entwurfId')) || null
	};
}

export const actions: Actions = {
	senden: async ({ request, params }) => {
		const { m, pf } = mailUndFirma(params);
		const e = lese(await request.formData());
		if (e.an.length === 0)
			return fail(400, { fehler: 'Bitte eine gültige Empfängeradresse angeben.' });
		if (!e.betreff) return fail(400, { fehler: 'Der Betreff fehlt.' });
		try {
			antwortSenden({
				mailId: m.id,
				an: e.an,
				betreff: e.betreff,
				html: e.html,
				anhangIds: e.anhangIds,
				signatur: e.signatur
			});
		} catch (err) {
			return fail(400, { fehler: (err as Error).message });
		}
		if (e.entwurfId) entwurfLoeschen(e.entwurfId);
		redirect(303, `/projekte/${pf.projektId}/firmen/${pf.id}?gesendet=1`);
	},
	entwurf: async ({ request, params }) => {
		const { m, pf } = mailUndFirma(params);
		const e = lese(await request.formData());
		const id = entwurfSpeichern(
			{
				art: 'antwort',
				projektId: pf.projektId,
				projektFirmaIds: [pf.id],
				antwortAufMailId: m.id,
				vorlageId: e.vorlageId,
				betreff: e.betreff,
				html: e.html,
				anhangIds: e.anhangIds,
				empfaenger: { [pf.id]: e.an }
			},
			e.entwurfId
		);
		return { entwurfId: id, gespeichertUm: new Date().toISOString() };
	},
	entwurfVerwerfen: async ({ request, params }) => {
		const { m } = mailUndFirma(params);
		const id = Number(feld(await request.formData(), 'entwurfId'));
		if (id) entwurfLoeschen(id);
		redirect(303, `/mails/${m.id}`);
	},
	anhangHochladen: async ({ request, params }) => {
		const { pf } = mailUndFirma(params);
		const fd = await request.formData();
		try {
			for (const file of fd
				.getAll('dateien')
				.filter((v): v is File => v instanceof File && v.size > 0)) {
				projektAnhangHinzufuegen(pf.projektId, (await dateiAusUpload(file)).id);
			}
		} catch (err) {
			return fail(400, { fehler: (err as Error).message });
		}
		return { hochgeladen: true };
	}
};
