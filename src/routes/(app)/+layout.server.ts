import { getEinstellung, setEinstellung } from '#lib/server/services/einstellungen.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	let neueVersion: string | null = null;
	const gesehen = getEinstellung('app.zuletztGeseheneVersion');
	if (!gesehen) setEinstellung('app.zuletztGeseheneVersion', __APP_VERSION__);
	else if (gesehen !== __APP_VERSION__) neueVersion = __APP_VERSION__;

	return {
		benutzer: locals.benutzer!,
		theme: locals.theme,
		neueVersion
	};
};
