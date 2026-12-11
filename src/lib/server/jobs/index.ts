import { log } from '../log';

type Job = { name: string; intervallMs: () => number; lauf: () => Promise<void> | void };

const jobs: Job[] = [];
const timer = new Map<string, NodeJS.Timeout>();
let gestartet = false;
let pausiert = false;
let laufend = 0;

/** Registriert einen wiederkehrenden Hintergrundjob (läuft im selben Prozess). */
export function registriereJob(job: Job) {
	jobs.push(job);
	if (gestartet) plane(job, 5_000);
}

function plane(job: Job, verzoegerung: number) {
	const t = setTimeout(() => {
		void (async () => {
			if (!pausiert) {
				laufend++;
				try {
					await job.lauf();
				} catch (error) {
					log.error('jobs', `Job ${job.name} fehlgeschlagen`, error);
				} finally {
					laufend--;
				}
			}
			plane(job, Math.max(10_000, job.intervallMs()));
		})();
	}, verzoegerung);
	t.unref();
	timer.set(job.name, t);
}

export function starteHintergrundjobs() {
	if (gestartet) return;
	gestartet = true;
	for (const job of jobs) plane(job, 5_000);
	log.info('jobs', `${jobs.length} Hintergrundjob(s) gestartet`);
}

/**
 * Hält alle Jobs an (z. B. für eine Wiederherstellung) und wartet, bis laufende Jobs fertig sind
 * (höchstens `maxWartenMs`). Gibt eine Funktion zum Fortsetzen zurück.
 */
export async function jobsAnhalten(maxWartenMs = 120_000): Promise<() => void> {
	pausiert = true;
	const ende = Date.now() + maxWartenMs;
	while (laufend > 0 && Date.now() < ende) {
		await new Promise((r) => setTimeout(r, 200));
	}
	if (laufend > 0) {
		pausiert = false;
		throw new Error('Hintergrundjobs laufen noch – bitte später erneut versuchen.');
	}
	return () => {
		pausiert = false;
	};
}
