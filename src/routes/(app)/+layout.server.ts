import { getEinstellung, setEinstellung } from '#lib/server/services/einstellungen.js';
import { ampel, dienstStatus } from '#lib/server/services/dienste.js';
import { imapKonfiguriert, mailKonto, smtpKonfiguriert } from '#lib/server/mail/konto.js';
import { entwuerfe } from '#lib/server/services/entwuerfe.js';
import { anzahlEingang } from '#lib/server/services/mails.js';
import { datumZeit } from '#lib/format.js';
import { pushoverKonfiguriert } from '#lib/server/services/pushover.js';
import { wenigSpeicher } from '#lib/server/services/speicherplatz.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	let neueVersion: string | null = null;
	const gesehen = getEinstellung('app.zuletztGeseheneVersion');
	if (!gesehen) setEinstellung('app.zuletztGeseheneVersion', __APP_VERSION__);
	else if (gesehen !== __APP_VERSION__) neueVersion = __APP_VERSION__;

	const k = mailKonto();
	const imap = dienstStatus('imap');
	// Deutlicher Hinweis, wenn der Abruf länger als 3 Intervalle fehlschlägt
	const imapStoerung =
		imapKonfiguriert(k) && imap.fehlversuche > 3 && imap.fehlerSeit
			? { seit: datumZeit(imap.fehlerSeit), meldung: imap.fehlermeldung ?? '' }
			: null;
	return {
		imapStoerung,
		wenigSpeicher: wenigSpeicher(),
		dienste: {
			imap: ampel(dienstStatus('imap'), imapKonfiguriert(k)),
			smtp: ampel(dienstStatus('smtp'), smtpKonfiguriert(k)),
			pushover: pushoverKonfiguriert() ? ampel(dienstStatus('pushover'), true) : null
		},
		anzahl: { entwuerfe: entwuerfe().length, eingang: anzahlEingang() },
		benutzer: locals.benutzer!,
		theme: locals.theme,
		neueVersion
	};
};
