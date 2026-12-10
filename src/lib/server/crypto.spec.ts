import { describe, expect, it } from 'vitest';
import { decrypt, encrypt, hashPassword, randomToken, sha256, verifyPassword } from './crypto';

const SECRET = 'test-secret-0123456789abcdef0123456789';

describe('Passwörter', () => {
	it('prüft richtige und falsche Passwörter', async () => {
		const hash = await hashPassword('geheim123');
		expect(hash.startsWith('scrypt$')).toBe(true);
		expect(await verifyPassword('geheim123', hash)).toBe(true);
		expect(await verifyPassword('falsch', hash)).toBe(false);
		expect(await verifyPassword('x', 'kaputt')).toBe(false);
	});
});

describe('Verschlüsselung', () => {
	it('ver- und entschlüsselt', () => {
		const enc = encrypt('imap-passwort', SECRET);
		expect(enc).not.toContain('imap-passwort');
		expect(decrypt(enc, SECRET)).toBe('imap-passwort');
	});
	it('erkennt falschen Schlüssel', () => {
		const enc = encrypt('x', SECRET);
		expect(() => decrypt(enc, SECRET + 'anders')).toThrow();
	});
});

describe('Tokens', () => {
	it('sind zufällig und lang', () => {
		expect(randomToken()).not.toBe(randomToken());
		expect(randomToken().length).toBeGreaterThanOrEqual(43);
		expect(sha256('a')).toHaveLength(64);
	});
});
