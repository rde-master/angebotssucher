// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	/** Version aus package.json, beim Build eingesetzt. */
	const __APP_VERSION__: string;

	namespace App {
		interface Locals {
			benutzer: { id: number; benutzername: string } | null;
			theme: 'auto' | 'light' | 'dark';
		}
		// interface Error {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
