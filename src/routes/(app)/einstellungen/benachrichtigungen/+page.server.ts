import { fail } from '@sveltejs/kit';
import { feld } from '#lib/server/form.js';
import { dienstStatus, meldeErfolg, meldeFehler } from '#lib/server/services/dienste.js';
import {
	PUSHOVER_ARTEN,
	appUrl,
	pushoverEinstellung,
	pushoverKonfiguriert,
	pushoverSenden,
	pushoverSpeichern,
	pushoverZuruecksetzen,
	zusammenfassung
} from '#lib/server/services/pushover.js';
import type { PushoverArt } from '#lib/server/services/einstellungen.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const e = pushoverEinstellung();
	// Schlüssel werden nie an den Browser gegeben, nur ob sie gesetzt sind
	return {
		eingerichtet: pushoverKonfiguriert(e),
		userKeyGesetzt: !!e.userKey,
		apiTokenGesetzt: !!e.apiToken,
		arten: e.arten,
		uhrzeit: e.uhrzeit,
		artenListe: PUSHOVER_ARTEN,
		dienst: dienstStatus('pushover')
	};
};

export const actions: Actions = {
	speichern: async ({ request }) => {
		const fd = await request.formData();
		const userKey = feld(fd, 'userKey').trim();
		const apiToken = feld(fd, 'apiToken').trim();
		const schluesselMuster = /^[A-Za-z0-9]{20,40}$/;
		const fehler: Record<string, string> = {};
		if (userKey && !schluesselMuster.test(userKey)) fehler.userKey = 'Ungültiger User-Key';
		if (apiToken && !schluesselMuster.test(apiToken)) fehler.apiToken = 'Ungültiges API-Token';
		const uhrzeit = feld(fd, 'uhrzeit');
		if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(uhrzeit)) fehler.uhrzeit = 'Ungültige Uhrzeit';
		if (Object.keys(fehler).length) return fail(400, { fehler });
		const arten = Object.fromEntries(
			PUSHOVER_ARTEN.map((a) => [a.art, fd.get(`art_${a.art}`) === 'on'])
		) as Record<PushoverArt, boolean>;
		pushoverSpeichern({ userKey, apiToken, arten, uhrzeit });
		return { gespeichert: true };
	},
	testen: async ({ url }) => {
		if (!pushoverKonfiguriert()) {
			return fail(400, { testFehler: 'Bitte zuerst User-Key und API-Token speichern.' });
		}
		try {
			await pushoverSenden({
				titel: 'Angebotssucher – Test',
				text: zusammenfassung() || 'Die Benachrichtigungen sind eingerichtet.',
				url: appUrl('/') ?? `${url.origin}/`
			});
			meldeErfolg('pushover');
			return { testOk: true };
		} catch (error) {
			meldeFehler('pushover', (error as Error).message);
			return fail(502, { testFehler: (error as Error).message });
		}
	},
	zuruecksetzen: () => {
		pushoverZuruecksetzen();
		return { zurueckgesetzt: true };
	}
};
