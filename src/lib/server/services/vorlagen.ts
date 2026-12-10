import { and, asc, eq } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { datei, textbaustein, vorlage, vorlageAnhang, VORLAGEN_TYPEN } from '../db/schema';
import { bereinigeEditorHtml } from '../mail/html';
import { unbekanntePlatzhalter } from '#lib/platzhalter.js';
import { protokolliere, type Quelle } from './aktivitaet';

export type Vorlage = typeof vorlage.$inferSelect;
export type VorlagenTyp = (typeof VORLAGEN_TYPEN)[number];

export const VORLAGEN_TYP_LABEL: Record<VorlagenTyp, string> = {
	anfrage: 'Anfrage',
	nachfassen: 'Nachfassen/Erinnerung',
	absage: 'Absage',
	auftrag: 'Auftrag',
	sonstiges: 'Sonstiges'
};

export type VorlageEingabe = {
	name: string;
	typ: VorlagenTyp;
	betreff: string;
	html: string;
	signatur: boolean;
};

export function vorlagenListe(typ?: VorlagenTyp | null) {
	const db = getDb();
	const liste = db
		.select()
		.from(vorlage)
		.where(typ ? eq(vorlage.typ, typ) : undefined)
		.orderBy(asc(vorlage.typ), asc(vorlage.name))
		.all();
	return liste.map((v) => ({
		...v,
		unbekannt: unbekanntePlatzhalter(`${v.betreff} ${v.html}`),
		anhaenge: vorlageAnhaenge(v.id).length
	}));
}

export function vorlageHolen(id: number): Vorlage | null {
	return getDb().select().from(vorlage).where(eq(vorlage.id, id)).get() ?? null;
}

export function vorlageAnhaenge(vorlageId: number) {
	return getDb()
		.select({ id: datei.id, name: datei.name, mime: datei.mime, groesse: datei.groesse })
		.from(vorlageAnhang)
		.innerJoin(datei, eq(vorlageAnhang.dateiId, datei.id))
		.where(eq(vorlageAnhang.vorlageId, vorlageId))
		.orderBy(asc(datei.name))
		.all();
}

function pruefe(e: VorlageEingabe) {
	if (!e.name.trim()) throw new Error('Der Name fehlt.');
	if (!VORLAGEN_TYPEN.includes(e.typ)) throw new Error('Unbekannter Vorlagentyp.');
}

export function vorlageAnlegen(
	e: VorlageEingabe,
	quelle: Quelle = 'ui'
): Vorlage & { unbekannt: string[] } {
	pruefe(e);
	const v = getDb()
		.insert(vorlage)
		.values({
			name: e.name.trim(),
			typ: e.typ,
			betreff: e.betreff.trim(),
			html: bereinigeEditorHtml(e.html),
			signatur: e.signatur
		})
		.returning()
		.get();
	protokolliere({ typ: 'vorlage', text: `Vorlage „${v.name}“ angelegt`, quelle });
	return { ...v, unbekannt: unbekanntePlatzhalter(`${v.betreff} ${v.html}`) };
}

export function vorlageAktualisieren(
	id: number,
	e: Partial<VorlageEingabe>,
	quelle: Quelle = 'ui'
) {
	const alt = vorlageHolen(id);
	if (!alt) throw new Error('Vorlage nicht gefunden.');
	const neu = { ...alt, ...e } as VorlageEingabe;
	pruefe(neu);
	getDb()
		.update(vorlage)
		.set({
			name: neu.name.trim(),
			typ: neu.typ,
			betreff: neu.betreff.trim(),
			html: bereinigeEditorHtml(neu.html),
			signatur: neu.signatur,
			aktualisiertAm: new Date().toISOString()
		})
		.where(eq(vorlage.id, id))
		.run();
	if (quelle !== 'ui')
		protokolliere({ typ: 'vorlage', text: `Vorlage „${neu.name}“ geändert`, quelle });
	return unbekanntePlatzhalter(`${neu.betreff} ${neu.html}`);
}

export function vorlageDuplizieren(id: number): Vorlage {
	const v = vorlageHolen(id);
	if (!v) throw new Error('Vorlage nicht gefunden.');
	const db = getDb();
	return db.transaction(() => {
		const kopie = db
			.insert(vorlage)
			.values({
				name: `${v.name} (Kopie)`,
				typ: v.typ,
				betreff: v.betreff,
				html: v.html,
				signatur: v.signatur
			})
			.returning()
			.get();
		for (const a of vorlageAnhaenge(id)) {
			db.insert(vorlageAnhang).values({ vorlageId: kopie.id, dateiId: a.id }).run();
		}
		return kopie;
	});
}

export function vorlageLoeschen(id: number) {
	getDb().delete(vorlage).where(eq(vorlage.id, id)).run();
}

export function vorlageAnhangHinzufuegen(vorlageId: number, dateiId: string) {
	getDb().insert(vorlageAnhang).values({ vorlageId, dateiId }).onConflictDoNothing().run();
}

export function vorlageAnhangEntfernen(vorlageId: number, dateiId: string) {
	getDb()
		.delete(vorlageAnhang)
		.where(and(eq(vorlageAnhang.vorlageId, vorlageId), eq(vorlageAnhang.dateiId, dateiId)))
		.run();
}

// ---- Textbausteine ----

export type Textbaustein = typeof textbaustein.$inferSelect;

export function textbausteine(): Textbaustein[] {
	return getDb()
		.select()
		.from(textbaustein)
		.orderBy(asc(textbaustein.sortierung), asc(textbaustein.name))
		.all();
}

export function textbausteinSpeichern(
	e: { name: string; kuerzel: string | null; html: string },
	id?: number
) {
	if (!e.name.trim()) throw new Error('Der Name fehlt.');
	const kuerzel = e.kuerzel?.trim().replace(/^[;/]/, '').toLowerCase() || null;
	if (kuerzel && !/^[a-z0-9äöüß_-]{1,20}$/.test(kuerzel)) {
		throw new Error(
			'Das Kürzel darf nur Buchstaben, Ziffern, - und _ enthalten (max. 20 Zeichen).'
		);
	}
	const werte = { name: e.name.trim(), kuerzel, html: bereinigeEditorHtml(e.html) };
	const db = getDb();
	if (id) db.update(textbaustein).set(werte).where(eq(textbaustein.id, id)).run();
	else db.insert(textbaustein).values(werte).run();
}

export function textbausteinLoeschen(id: number) {
	getDb().delete(textbaustein).where(eq(textbaustein.id, id)).run();
}
