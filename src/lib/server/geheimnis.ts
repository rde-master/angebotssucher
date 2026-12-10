import { decrypt, encrypt } from './crypto';

let secret: string | undefined = process.env.APP_SECRET;

export function setAppSecret(value: string) {
	secret = value;
}

function key(): string {
	if (!secret) throw new Error('APP_SECRET ist nicht gesetzt');
	return secret;
}

export function verschluesseln(text: string): string {
	return encrypt(text, key());
}

export function entschluesseln(payload: string): string {
	return decrypt(payload, key());
}
