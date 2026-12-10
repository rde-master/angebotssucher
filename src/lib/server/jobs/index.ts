import { log } from '../log';

type Job = { name: string; intervallMs: () => number; lauf: () => Promise<void> | void };

const jobs: Job[] = [];
const timer = new Map<string, NodeJS.Timeout>();
let gestartet = false;

/** Registriert einen wiederkehrenden Hintergrundjob (läuft im selben Prozess). */
export function registriereJob(job: Job) {
	jobs.push(job);
	if (gestartet) plane(job, 5_000);
}

function plane(job: Job, verzoegerung: number) {
	const t = setTimeout(() => {
		void (async () => {
			try {
				await job.lauf();
			} catch (error) {
				log.error('jobs', `Job ${job.name} fehlgeschlagen`, error);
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
