import { eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '../db/instance';
import {
	angebotDatei,
	firma,
	kontakt,
	mail,
	mailAnhang,
	notiz,
	projekt,
	projektAnhang,
	projektFirma,
	vorlageAnhang
} from '../db/schema';

export type SuchTyp = 'firma' | 'kontakt' | 'projekt' | 'mail' | 'notiz' | 'datei';

export const SUCH_TYPEN: { typ: SuchTyp; label: string }[] = [
	{ typ: 'projekt', label: 'Projekte' },
	{ typ: 'firma', label: 'Firmen' },
	{ typ: 'kontakt', label: 'Kontakte' },
	{ typ: 'mail', label: 'Mails' },
	{ typ: 'notiz', label: 'Notizen' },
	{ typ: 'datei', label: 'Anhänge' }
];

export type SuchTreffer = {
	typ: SuchTyp;
	ref: number | string;
	/** HTML mit <mark>-Hervorhebung, sonst escaped */
	titel: string;
	ausschnitt: string;
	untertitel: string | null;
	href: string;
};

const START = '\u0002';
const ENDE = '\u0003';

function esc(s: string): string {
	return s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}

/** Escaped den Text und wandelt die FTS-Marker in <mark> um. */
export function markiere(text: string): string {
	return esc(text).replaceAll(START, '<mark>').replaceAll(ENDE, '</mark>');
}

/** Baut aus einer Eingabe eine sichere FTS5-Abfrage (alle Wörter, als Präfix). */
export function ftsAbfrage(eingabe: string): string | null {
	const woerter = eingabe
		.normalize('NFC')
		.split(/[\s"'()*:^{}[\]+\-,;.!?/\\]+/)
		.map((w) => w.trim())
		.filter((w) => w.length > 0)
		.slice(0, 8);
	if (woerter.length === 0) return null;
	return woerter.map((w) => `"${w}"*`).join(' ');
}

type Roh = { typ: SuchTyp; ref: string; titel: string; ausschnitt: string };

/** Volltextsuche über Firmen, Kontakte, Projekte, Mails, Notizen und Anhänge. */
export function suchen(eingabe: string, limit = 120): SuchTreffer[] {
	const abfrage = ftsAbfrage(eingabe);
	if (!abfrage) return [];
	const db = getDb();
	const roh = db.all<Roh>(
		sql`select typ, ref,
			highlight(suche, 2, ${START}, ${ENDE}) as titel,
			snippet(suche, 3, ${START}, ${ENDE}, '…', 14) as ausschnitt
		from suche where suche match ${abfrage}
		order by bm25(suche, 0, 0, 5.0, 1.0) limit ${limit}`
	);
	return aufloesen(roh);
}

const ids = (roh: Roh[], typ: SuchTyp) =>
	roh.filter((r) => r.typ === typ).map((r) => Number(r.ref));

/** Ergänzt Links und Untertitel (Firma, Projekt) zu den Treffern. */
function aufloesen(roh: Roh[]): SuchTreffer[] {
	const db = getDb();
	const kontakte = new Map(
		db
			.select({ id: kontakt.id, firmaId: kontakt.firmaId, firmaName: firma.name })
			.from(kontakt)
			.innerJoin(firma, eq(firma.id, kontakt.firmaId))
			.where(inArray(kontakt.id, [0, ...ids(roh, 'kontakt')]))
			.all()
			.map((k) => [k.id, k])
	);
	const mails = new Map(
		db
			.select({
				id: mail.id,
				richtung: mail.richtung,
				datum: mail.datum,
				firmaName: firma.name,
				projektTitel: projekt.titel
			})
			.from(mail)
			.leftJoin(firma, eq(firma.id, mail.firmaId))
			.leftJoin(projekt, eq(projekt.id, mail.projektId))
			.where(inArray(mail.id, [0, ...ids(roh, 'mail')]))
			.all()
			.map((m) => [m.id, m])
	);
	const notizen = new Map(
		db
			.select({
				id: notiz.id,
				projektId: notiz.projektId,
				firmaId: notiz.firmaId,
				projektFirmaId: notiz.projektFirmaId,
				mailId: notiz.mailId,
				firmaName: firma.name,
				projektTitel: projekt.titel
			})
			.from(notiz)
			.leftJoin(projektFirma, eq(projektFirma.id, notiz.projektFirmaId))
			.leftJoin(firma, sql`${firma.id} = coalesce(${notiz.firmaId}, ${projektFirma.firmaId})`)
			.leftJoin(projekt, eq(projekt.id, notiz.projektId))
			.where(inArray(notiz.id, [0, ...ids(roh, 'notiz')]))
			.all()
			.map((n) => [n.id, n])
	);
	const dateiIds = ['', ...roh.filter((r) => r.typ === 'datei').map((r) => String(r.ref))];
	const dateiMail = new Map(
		db
			.select({ dateiId: mailAnhang.dateiId, mailId: mailAnhang.mailId })
			.from(mailAnhang)
			.where(inArray(mailAnhang.dateiId, dateiIds))
			.all()
			.map((d) => [d.dateiId, d.mailId])
	);
	const dateiProjekt = new Map(
		db
			.select({ dateiId: projektAnhang.dateiId, projektId: projektAnhang.projektId })
			.from(projektAnhang)
			.where(inArray(projektAnhang.dateiId, dateiIds))
			.all()
			.map((d) => [d.dateiId, d.projektId])
	);
	const dateiVorlage = new Map(
		db
			.select({ dateiId: vorlageAnhang.dateiId, vorlageId: vorlageAnhang.vorlageId })
			.from(vorlageAnhang)
			.where(inArray(vorlageAnhang.dateiId, dateiIds))
			.all()
			.map((d) => [d.dateiId, d.vorlageId])
	);
	const dateiAngebot = new Set(
		db
			.select({ dateiId: angebotDatei.dateiId })
			.from(angebotDatei)
			.where(inArray(angebotDatei.dateiId, dateiIds))
			.all()
			.map((d) => d.dateiId)
	);

	const treffer: SuchTreffer[] = [];
	for (const r of roh) {
		const titel = markiere(r.titel ?? '');
		const ausschnitt = markiere(r.ausschnitt ?? '');
		const basis = { typ: r.typ, ref: r.ref, titel, ausschnitt };
		const id = Number(r.ref);
		switch (r.typ) {
			case 'firma':
				treffer.push({ ...basis, untertitel: null, href: `/firmen/${id}` });
				break;
			case 'projekt':
				treffer.push({ ...basis, untertitel: null, href: `/projekte/${id}` });
				break;
			case 'kontakt': {
				const k = kontakte.get(id);
				if (k) treffer.push({ ...basis, untertitel: k.firmaName, href: `/firmen/${k.firmaId}` });
				break;
			}
			case 'mail': {
				const m = mails.get(id);
				if (!m) break;
				const teile = [m.firmaName, m.projektTitel].filter(Boolean).join(' · ');
				treffer.push({
					...basis,
					titel: titel || '(ohne Betreff)',
					untertitel: `${m.richtung === 'aus' ? 'Gesendet' : 'Empfangen'}${teile ? ` · ${teile}` : ''}`,
					href: `/mails/${id}`
				});
				break;
			}
			case 'notiz': {
				const n = notizen.get(id);
				if (!n) break;
				const href = n.mailId
					? `/mails/${n.mailId}`
					: n.projektFirmaId && n.projektId
						? `/projekte/${n.projektId}/firmen/${n.projektFirmaId}`
						: n.projektId
							? `/projekte/${n.projektId}`
							: `/firmen/${n.firmaId}`;
				treffer.push({
					...basis,
					titel: ausschnitt,
					ausschnitt: '',
					untertitel: [n.firmaName, n.projektTitel].filter(Boolean).join(' · ') || null,
					href
				});
				break;
			}
			case 'datei': {
				const dId = String(r.ref);
				const mailId = dateiMail.get(dId);
				const projektId = dateiProjekt.get(dId);
				const vorlageId = dateiVorlage.get(dId);
				const href = mailId
					? `/mails/${mailId}`
					: projektId
						? `/projekte/${projektId}`
						: vorlageId
							? `/vorlagen/${vorlageId}`
							: `/dateien/${dId}`;
				treffer.push({
					...basis,
					untertitel: dateiAngebot.has(dId)
						? 'Angebot'
						: mailId
							? 'Mail-Anhang'
							: projektId
								? 'Projekt-Anhang'
								: vorlageId
									? 'Vorlagen-Anhang'
									: null,
					href
				});
				break;
			}
		}
	}
	return treffer;
}
