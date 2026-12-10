import { error } from '@sveltejs/kit';
import { basisUrl } from '#lib/server/basis-url.js';
import { kalenderFeed, kalenderTokenPruefen } from '#lib/server/services/kalender.js';
import type { RequestHandler } from './$types';

/** Abonnierbarer Kalender-Feed; geschützt nur durch den geheimen Token in der URL (nur lesend). */
export const GET: RequestHandler = ({ params, url }) => {
	if (!kalenderTokenPruefen(params.token)) error(404, 'Nicht gefunden');
	const basis = basisUrl() ?? url.origin;
	return new Response(kalenderFeed(basis), {
		headers: {
			'content-type': 'text/calendar; charset=utf-8',
			'content-disposition': 'inline; filename="angebotssucher.ics"',
			'cache-control': 'private, max-age=300',
			'x-robots-tag': 'noindex'
		}
	});
};
