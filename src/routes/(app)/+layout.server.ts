import { getEinstellung, setEinstellung } from '#lib/server/services/einstellungen.js';
import { ampel, dienstStatus } from '#lib/server/services/dienste.js';
import { imapKonfiguriert, mailKonto, smtpKonfiguriert } from '#lib/server/mail/konto.js';
import { entwuerfe } from '#lib/server/services/entwuerfe.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	let neueVersion: string | null = null;
	const gesehen = getEinstellung('app.zuletztGeseheneVersion');
	if (!gesehen) setEinstellung('app.zuletztGeseheneVersion', __APP_VERSION__);
	else if (gesehen !== __APP_VERSION__) neueVersion = __APP_VERSION__;

	const k = mailKonto();
	return {
		dienste: {
			imap: ampel(dienstStatus('imap'), imapKonfiguriert(k)),
			smtp: ampel(dienstStatus('smtp'), smtpKonfiguriert(k))
		},
		anzahl: { entwuerfe: entwuerfe().length },
		benutzer: locals.benutzer!,
		theme: locals.theme,
		neueVersion
	};
};
