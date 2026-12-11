import { apiAnfrage } from '#lib/server/api/rest.js';
import type { RequestHandler } from './$types';

const handler: RequestHandler = ({ request, url, params }) =>
	apiAnfrage(request, url, `/${params.pfad}`);

export const GET = handler;
export const POST = handler;
export const PATCH = handler;
export const fallback = handler;
