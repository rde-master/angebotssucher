import { fail } from '@sveltejs/kit';
import { feld } from './form';
import { renderMarkdown } from './markdown';
import {
	notizAktualisieren,
	notizAnlegen,
	notizenFuer,
	notizLoeschen,
	type Notiz,
	type NotizZiel
} from './services/notizen';

export function notizenMitHtml(notizen: Notiz[]) {
	return notizen.map((n) => ({ ...n, html: renderMarkdown(n.text) }));
}

export function ladeNotizen(ziel: NotizZiel) {
	return notizenMitHtml(notizenFuer(ziel));
}

/** Form-Actions für Notizen an einem Ziel (Projekt, Firma, Firma im Projekt). */
export function notizAktionen(ziel: (params: Record<string, string>) => NotizZiel, prefix = '') {
	return {
		[`${prefix}notizAnlegen`]: async ({
			request,
			params
		}: {
			request: Request;
			params: Record<string, string>;
		}) => {
			const fd = await request.formData();
			try {
				notizAnlegen(ziel(params), feld(fd, 'text'));
			} catch (error) {
				return fail(400, { fehler: (error as Error).message });
			}
			return { ok: true };
		},
		[`${prefix}notizSpeichern`]: async ({ request }: { request: Request }) => {
			const fd = await request.formData();
			try {
				notizAktualisieren(Number(feld(fd, 'id')), feld(fd, 'text'));
			} catch (error) {
				return fail(400, { fehler: (error as Error).message });
			}
			return { ok: true };
		},
		[`${prefix}notizLoeschen`]: async ({ request }: { request: Request }) => {
			const fd = await request.formData();
			notizLoeschen(Number(feld(fd, 'id')));
			return { ok: true };
		}
	};
}
