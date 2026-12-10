/** Registriert alle Hintergrundjobs. Wird beim Start einmal importiert. */
import { abrufen } from '../mail/empfang';
import { verarbeiteWarteschlange } from '../mail/versand';
import { getEinstellung } from '../services/einstellungen';
import { taeglicheZusammenfassung } from '../services/pushover';
import { texteExtrahieren } from '../services/textextraktion';
import { protokollAufraeumen } from '../services/protokoll';
import { registriereJob, starteHintergrundjobs } from './index';

registriereJob({ name: 'versand', intervallMs: () => 30_000, lauf: verarbeiteWarteschlange });
registriereJob({
	name: 'abruf',
	intervallMs: () => Math.max(1, getEinstellung('mail.abrufMinuten')) * 60_000,
	// Fehler sind bereits im Fehlerprotokoll und im Dienststatus vermerkt
	lauf: () =>
		abrufen().then(
			() => undefined,
			() => undefined
		)
});
registriereJob({
	name: 'pdf-text',
	intervallMs: () => 5 * 60_000,
	lauf: () => texteExtrahieren(10)
});
registriereJob({
	name: 'zusammenfassung',
	intervallMs: () => 60_000,
	lauf: () => taeglicheZusammenfassung()
});
registriereJob({
	name: 'protokoll-aufraeumen',
	intervallMs: () => 6 * 3_600_000,
	lauf: () => protokollAufraeumen(90)
});

export { starteHintergrundjobs };
