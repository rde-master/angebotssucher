import path from 'node:path';

let dataDir = process.env.DATA_DIR || '/data';

export function setDataDir(dir: string) {
	dataDir = dir;
}

export function getDataDir(): string {
	return dataDir;
}

/** Pfade im Datenverzeichnis. Werden nie aus Nutzereingaben gebildet. */
export const pfade = {
	dateien: () => path.join(dataDir, 'dateien'),
	mails: () => path.join(dataDir, 'mails'),
	sicherungen: () => path.join(dataDir, 'sicherungen'),
	datenbank: () => path.join(dataDir, 'angebotssucher.db')
};
