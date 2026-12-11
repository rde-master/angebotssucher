import { speicherplatz } from '#lib/server/services/speicherplatz.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ speicher: speicherplatz() });
