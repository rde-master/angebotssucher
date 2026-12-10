/** Registriert alle Hintergrundjobs. Wird beim Start einmal importiert. */
import { verarbeiteWarteschlange } from '../mail/versand';
import { protokollAufraeumen } from '../services/protokoll';
import { registriereJob, starteHintergrundjobs } from './index';

registriereJob({ name: 'versand', intervallMs: () => 30_000, lauf: verarbeiteWarteschlange });
registriereJob({
	name: 'protokoll-aufraeumen',
	intervallMs: () => 6 * 3_600_000,
	lauf: () => protokollAufraeumen(90)
});

export { starteHintergrundjobs };
