import { basisUrl } from '#lib/server/basis-url.js';
import { openApiDokument } from '#lib/server/api/openapi.js';
import type { RequestHandler } from './$types';

/** OpenAPI-Beschreibung (öffentlich, enthält keine Daten). */
export const GET: RequestHandler = ({ url }) =>
	new Response(
		JSON.stringify(openApiDokument(basisUrl() ?? url.origin, __APP_VERSION__), null, 2),
		{
			headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' }
		}
	);
