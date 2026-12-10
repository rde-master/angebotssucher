import { redirect } from '@sveltejs/kit';
import { clearSessionCookie, SESSION_COOKIE } from '#lib/server/http.js';
import { abmelden } from '#lib/server/services/auth.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/');

export const actions: Actions = {
	default: ({ cookies }) => {
		abmelden(cookies.get(SESSION_COOKIE));
		clearSessionCookie(cookies);
		redirect(303, '/login');
	}
};
