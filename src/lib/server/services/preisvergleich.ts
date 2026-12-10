import { and, eq, inArray } from 'drizzle-orm';
import { getDb } from '../db/instance';
import { angebot } from '../db/schema';
import { getEinstellung, type Kriterium } from './einstellungen';
import { projektBudgets, projektFirmen, projektHolen, type ProjektFirmaZeile } from './projekte';

export type VergleichsAngebot = {
	pf: ProjektFirmaZeile;
	angebotId: number;
	bezeichnung: string;
	bruttoCent: number;
	gueltigBis: string | null;
	kriterien: Record<string, string | number | null>;
	guenstigst: boolean;
	/** Differenz zum günstigsten Angebot */
	differenzCent: number;
	differenzProzent: number;
	/** Abweichung vom Budget (positiv = über Budget) */
	budgetDiffCent: number | null;
	budgetDiffProzent: number | null;
};

export type VergleichsGruppe = {
	gewerkId: number | null;
	gewerkName: string;
	budgetCent: number | null;
	angebote: VergleichsAngebot[];
	/** Firmen der Gruppe ohne aktuelles Angebot */
	ohneAngebot: ProjektFirmaZeile[];
};

/**
 * Preisvergleich je Gewerk (nach Brutto, aktuelles Angebot je Firma).
 * Budget: das Gewerksbudget; gibt es nur eine Gruppe, ersatzweise das Projektbudget.
 */
export function preisvergleich(projektId: number): {
	gruppen: VergleichsGruppe[];
	kriterien: Kriterium[];
} {
	const p = projektHolen(projektId);
	const pfs = projektFirmen(projektId).filter(
		(f) => f.statusRolle !== 'abgesagt' && f.statusRolle !== 'abgelehnt'
	);
	const budgets = new Map(projektBudgets(projektId).map((b) => [b.gewerkId, b.budgetCent]));
	const aktuelle = pfs.length
		? getDb()
				.select()
				.from(angebot)
				.where(
					and(
						inArray(
							angebot.projektFirmaId,
							pfs.map((f) => f.id)
						),
						eq(angebot.aktuell, true)
					)
				)
				.all()
		: [];
	const gruppenMap = new Map<number | null, ProjektFirmaZeile[]>();
	for (const f of pfs) {
		const liste = gruppenMap.get(f.gewerkId) ?? [];
		liste.push(f);
		gruppenMap.set(f.gewerkId, liste);
	}
	const gruppen: VergleichsGruppe[] = [...gruppenMap.entries()].map(([gewerkId, firmen]) => {
		const budgetCent =
			(gewerkId !== null ? budgets.get(gewerkId) : undefined) ??
			(gruppenMap.size === 1 ? (p?.budgetCent ?? null) : null);
		const mitAngebot = firmen
			.map((f) => ({ f, a: aktuelle.find((a) => a.projektFirmaId === f.id) }))
			.filter((x) => x.a)
			.sort((x, y) => x.a!.bruttoCent - y.a!.bruttoCent);
		const minimum = mitAngebot[0]?.a!.bruttoCent ?? 0;
		return {
			gewerkId,
			gewerkName: firmen[0].gewerkName ?? 'Ohne Gewerk',
			budgetCent,
			ohneAngebot: firmen.filter((f) => !aktuelle.some((a) => a.projektFirmaId === f.id)),
			angebote: mitAngebot.map(({ f, a }) => ({
				pf: f,
				angebotId: a!.id,
				bezeichnung: a!.bezeichnung,
				bruttoCent: a!.bruttoCent,
				gueltigBis: a!.gueltigBis,
				kriterien: a!.kriterien,
				guenstigst: a!.bruttoCent === minimum,
				differenzCent: a!.bruttoCent - minimum,
				differenzProzent: minimum > 0 ? ((a!.bruttoCent - minimum) / minimum) * 100 : 0,
				budgetDiffCent: budgetCent !== null ? a!.bruttoCent - budgetCent : null,
				budgetDiffProzent: budgetCent ? ((a!.bruttoCent - budgetCent) / budgetCent) * 100 : null
			}))
		};
	});
	gruppen.sort((a, b) =>
		a.gewerkId === null ? 1 : b.gewerkId === null ? -1 : a.gewerkName.localeCompare(b.gewerkName)
	);
	return { gruppen, kriterien: getEinstellung('angebot.kriterien') };
}
