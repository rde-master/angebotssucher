import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { f, leseFormular } from '#lib/server/form.js';
import { KRITERIUM_TYPEN, kriterienSpeichern } from '#lib/server/services/angebote.js';
import { getEinstellung, setEinstellung } from '#lib/server/services/einstellungen.js';
import type { Actions, PageServerLoad } from './$types';

const kriterienSchema = z
	.array(
		z.object({
			schluessel: z.string().max(40).nullish(),
			name: z.string().trim().max(60),
			typ: z.enum(['text', 'zahl', 'datum', 'bewertung'])
		})
	)
	.max(20, 'Höchstens 20 Kriterien');

const fristenSchema = z.object({
	nachfassenTage: f.int(1, 90),
	angebotAblaufTage: f.int(1, 90)
});

export const load: PageServerLoad = () => ({
	kriterien: getEinstellung('angebot.kriterien'),
	typen: KRITERIUM_TYPEN,
	nachfassenTage: getEinstellung('erinnerung.nachfassenTage'),
	angebotAblaufTage: getEinstellung('erinnerung.angebotAblaufTage')
});

export const actions: Actions = {
	kriterien: async ({ request }) => {
		const fd = await request.formData();
		const text = (n: string) => fd.getAll(n).map((v) => (typeof v === 'string' ? v : ''));
		const namen = text('name');
		const typen = text('typ');
		const schluessel = text('schluessel');
		const roh = namen.map((name, i) => ({
			name,
			typ: typen[i],
			schluessel: schluessel[i] || null
		}));
		const p = kriterienSchema.safeParse(roh);
		if (!p.success) return fail(400, { kriterienFehler: p.error.issues[0]?.message ?? 'Ungültig' });
		kriterienSpeichern(p.data);
		return { kriterienGespeichert: true };
	},
	fristen: async ({ request }) => {
		const form = await leseFormular(request, fristenSchema);
		if (!form.ok) return form.antwort;
		setEinstellung('erinnerung.nachfassenTage', form.daten.nachfassenTage);
		setEinstellung('erinnerung.angebotAblaufTage', form.daten.angebotAblaufTage);
		return { fristenGespeichert: true };
	}
};
