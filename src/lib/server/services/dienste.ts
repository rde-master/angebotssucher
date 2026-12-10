import { getEinstellung, setEinstellung, type DienstStatus } from './einstellungen';

export type Dienst = 'imap' | 'smtp' | 'pushover';
export type Ampel = 'ok' | 'warnung' | 'fehler' | 'unbekannt';

const KEY = { imap: 'dienst.imap', smtp: 'dienst.smtp', pushover: 'dienst.pushover' } as const;

export function dienstStatus(d: Dienst): DienstStatus {
	return getEinstellung(KEY[d]);
}

export function meldeErfolg(d: Dienst, jetzt = new Date()) {
	const alt = dienstStatus(d);
	setEinstellung(KEY[d], {
		...alt,
		letzterErfolg: jetzt.toISOString(),
		fehlversuche: 0,
		fehlerSeit: null,
		hinweisGesendet: false
	});
}

/** Meldet einen Fehler und gibt die Anzahl aufeinanderfolgender Fehlversuche zurück. */
export function meldeFehler(d: Dienst, meldung: string, jetzt = new Date()): DienstStatus {
	const alt = dienstStatus(d);
	const neu: DienstStatus = {
		...alt,
		letzterFehler: jetzt.toISOString(),
		fehlermeldung: meldung,
		fehlerSeit: alt.fehlerSeit ?? jetzt.toISOString(),
		fehlversuche: alt.fehlversuche + 1
	};
	setEinstellung(KEY[d], neu);
	return neu;
}

export function markiereHinweisGesendet(d: Dienst) {
	setEinstellung(KEY[d], { ...dienstStatus(d), hinweisGesendet: true });
}

/** Ampel: Fehler, wenn der letzte Versuch fehlschlug; Warnung bei einzelnem Fehler nach Erfolg. */
export function ampel(s: DienstStatus, konfiguriert: boolean): Ampel {
	if (!konfiguriert) return 'unbekannt';
	if (s.fehlversuche >= 2) return 'fehler';
	if (s.fehlversuche === 1) return s.letzterErfolg ? 'warnung' : 'fehler';
	return s.letzterErfolg ? 'ok' : 'unbekannt';
}
