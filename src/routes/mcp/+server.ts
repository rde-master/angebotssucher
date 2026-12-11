import { mcpAnfrage } from '#lib/server/api/mcp.js';
import { bearerToken, tokenPruefen } from '#lib/server/services/tokens.js';
import type { RequestHandler } from './$types';

/** MCP über Streamable HTTP; nur mit MCP-Token. */
const handler: RequestHandler = async ({ request }) => {
	if (!tokenPruefen(bearerToken(request), ['mcp'])) {
		return new Response(
			JSON.stringify({
				jsonrpc: '2.0',
				error: { code: -32001, message: 'Nicht angemeldet: gültiger MCP-Token erforderlich.' },
				id: null
			}),
			{
				status: 401,
				headers: { 'content-type': 'application/json', 'www-authenticate': 'Bearer' }
			}
		);
	}
	return mcpAnfrage(request, __APP_VERSION__);
};

export const GET = handler;
export const POST = handler;
export const DELETE = handler;
