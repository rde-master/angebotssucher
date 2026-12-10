import type { Cookies } from '@sveltejs/kit';

export const SESSION_COOKIE = 'sitzung';

export function setSessionCookie(cookies: Cookies, token: string, expires: Date, secure: boolean) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure,
		expires
	});
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

/** Nur relative Pfade innerhalb der App als Weiterleitungsziel erlauben. */
export function sicheresZiel(ziel: string | null | undefined, fallback = '/'): string {
	if (!ziel || !ziel.startsWith('/') || ziel.startsWith('//') || ziel.startsWith('/\\'))
		return fallback;
	return ziel;
}
