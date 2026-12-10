import { json } from '@sveltejs/kit';
import { fortschritt } from '#lib/server/mail/versand.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ url }) => {
	const gruppe = url.searchParams.get('gruppe') ?? '';
	if (!/^[0-9a-f-]{36}$/.test(gruppe)) return json({ gesamt: 0, gesendet: 0, fehler: 0, offen: 0 });
	return json(fortschritt(gruppe), { headers: { 'cache-control': 'no-store' } });
};
