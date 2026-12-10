import type { ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { APP_SECRET } from '$app/env/private';
import { requireAppSecret } from '#lib/env-parsers.js';
import { initDatabase } from '#lib/server/db/index.js';

export const init: ServerInit = async () => {
	if (building) return;
	requireAppSecret(APP_SECRET);
	await initDatabase();
};
