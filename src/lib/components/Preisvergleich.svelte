<script lang="ts">
	/**
	 * Preisvergleich je Gewerk: Balken (Brutto, aktuelles Angebot je Firma) mit Budgetlinie
	 * und darunter die Vergleichstabelle (auch als zugängliche Tabellenansicht der Balken).
	 */
	import { datum, euro, prozent, sterne } from '#lib/format.js';

	type Kriterium = {
		schluessel: string;
		name: string;
		typ: 'text' | 'zahl' | 'datum' | 'bewertung';
	};
	type Angebot = {
		pf: { id: number; firmaName: string };
		angebotId: number;
		bezeichnung: string;
		bruttoCent: number;
		gueltigBis: string | null;
		kriterien: Record<string, string | number | null>;
		guenstigst: boolean;
		differenzCent: number;
		differenzProzent: number;
		budgetDiffCent: number | null;
		budgetDiffProzent: number | null;
	};
	type Gruppe = {
		gewerkId: number | null;
		gewerkName: string;
		budgetCent: number | null;
		angebote: Angebot[];
		ohneAngebot: { id: number; firmaName: string }[];
	};

	let {
		gruppen,
		kriterien,
		projektId
	}: { gruppen: Gruppe[]; kriterien: Kriterium[]; projektId: number } = $props();

	let filter = $state<string>('alle');
	let sichtbar = $derived(
		filter === 'alle' ? gruppen : gruppen.filter((g) => String(g.gewerkId) === filter)
	);
	let mitAngeboten = $derived(gruppen.some((g) => g.angebote.length > 0));

	function maximum(g: Gruppe): number {
		return Math.max(1, g.budgetCent ?? 0, ...g.angebote.map((a) => a.bruttoCent)) * 1.08;
	}
	const anteil = (wert: number, max: number) => `${Math.min(100, (wert / max) * 100)}%`;
	function kriteriumText(k: Kriterium, v: string | number | null | undefined): string {
		if (v === null || v === undefined || v === '') return '–';
		if (k.typ === 'bewertung') return sterne(Number(v));
		if (k.typ === 'datum') return datum(String(v));
		return String(v);
	}
	const vorzeichen = (cent: number) => (cent > 0 ? '+' : cent < 0 ? '−' : '±');
</script>

<section class="card stack" aria-labelledby="preisvergleich-titel">
	<div class="row-between">
		<h2 id="preisvergleich-titel">Preisvergleich</h2>
		{#if gruppen.length > 1}
			<label class="row small">
				<span>Gewerk</span>
				<select bind:value={filter} style="width: auto">
					<option value="alle">Alle Gewerke</option>
					{#each gruppen as g (g.gewerkId)}<option value={String(g.gewerkId)}>
							{g.gewerkName}
						</option>{/each}
				</select>
			</label>
		{/if}
	</div>

	{#if !mitAngeboten}
		<p class="small muted" style="margin: 0">
			Noch keine Angebote. Angebote entstehen per „Als Angebot markieren“ an einem Mail-Anhang oder
			über „+ Angebot“ bei der Firma.
		</p>
	{/if}

	{#each sichtbar as g (g.gewerkId)}
		{#if g.angebote.length || g.ohneAngebot.length}
			<div class="gruppe stack-sm">
				<div class="row-between">
					<h3>{g.gewerkName}</h3>
					<span class="small muted">
						{g.angebote.length} Angebot(e){#if g.budgetCent !== null}&nbsp;· Budget {euro(
								g.budgetCent
							)}{/if}
					</span>
				</div>

				{#if g.angebote.length}
					{@const max = maximum(g)}
					<figure class="diagramm" aria-label="Bruttopreise {g.gewerkName}">
						<figcaption class="visually-hidden">
							Bruttopreis je Firma{#if g.budgetCent !== null}, Budget {euro(g.budgetCent)}{/if}.
							Details in der Tabelle darunter.
						</figcaption>
						<div class="zeilen">
							{#each g.angebote as a (a.angebotId)}
								<a
									class="zeile"
									href="/projekte/{projektId}/firmen/{a.pf.id}"
									title="{a.pf.firmaName}: {euro(a.bruttoCent)} brutto{a.budgetDiffCent !== null
										? ` (${vorzeichen(a.budgetDiffCent)}${euro(Math.abs(a.budgetDiffCent))} zum Budget)`
										: ''}"
								>
									<span class="name">{a.pf.firmaName}</span>
									<span class="spur">
										<span class="balken" style="width: {anteil(a.bruttoCent, max)}"></span>
										{#if g.budgetCent !== null}
											<span class="budget" style="left: {anteil(g.budgetCent, max)}"></span>
										{/if}
									</span>
									<span class="wert">
										{euro(a.bruttoCent)}
										{#if a.guenstigst}<span class="badge badge-success">✓ günstigstes</span>{/if}
										{#if a.budgetDiffCent !== null && a.budgetDiffCent > 0}<span class="ueber">
												▲ über Budget
											</span>{/if}
									</span>
								</a>
							{/each}
						</div>
						{#if g.budgetCent !== null}
							<div class="legende small muted">
								<span class="budget-muster" aria-hidden="true"></span> Budget {euro(g.budgetCent)}
							</div>
						{/if}
					</figure>

					<div class="table-wrap">
						<table class="vergleich">
							<thead>
								<tr>
									<th scope="col">Kriterium</th>
									{#each g.angebote as a (a.angebotId)}
										<th scope="col">
											<a href="/projekte/{projektId}/firmen/{a.pf.id}">{a.pf.firmaName}</a>
										</th>
									{/each}
								</tr>
							</thead>
							<tbody>
								<tr>
									<th scope="row">Brutto</th>
									{#each g.angebote as a (a.angebotId)}
										<td class:bester={a.guenstigst}>
											<strong>{euro(a.bruttoCent)}</strong>
											<div class="small faint">{a.bezeichnung}</div>
										</td>
									{/each}
								</tr>
								<tr>
									<th scope="row">Differenz</th>
									{#each g.angebote as a (a.angebotId)}
										<td>
											{#if a.guenstigst}<span class="small">✓ günstigstes</span>{:else}
												+{euro(a.differenzCent)}
												<span class="small muted">(+{prozent(a.differenzProzent)})</span>
											{/if}
										</td>
									{/each}
								</tr>
								{#if g.budgetCent !== null}
									<tr>
										<th scope="row">Zum Budget</th>
										{#each g.angebote as a (a.angebotId)}
											<td
												class:ueber-budget={(a.budgetDiffCent ?? 0) > 0}
												class:unter-budget={(a.budgetDiffCent ?? 0) <= 0}
											>
												{(a.budgetDiffCent ?? 0) > 0 ? '▲' : '▼'}
												{vorzeichen(a.budgetDiffCent ?? 0)}{euro(Math.abs(a.budgetDiffCent ?? 0))}
												<span class="small">
													({vorzeichen(a.budgetDiffCent ?? 0)}{prozent(
														Math.abs(a.budgetDiffProzent ?? 0)
													)})
												</span>
												<div class="small">
													{(a.budgetDiffCent ?? 0) > 0 ? 'über' : 'unter'} Budget
												</div>
											</td>
										{/each}
									</tr>
								{/if}
								<tr>
									<th scope="row">Gültig bis</th>
									{#each g.angebote as a (a.angebotId)}<td>{datum(a.gueltigBis)}</td>{/each}
								</tr>
								{#each kriterien as k (k.schluessel)}
									{#if g.angebote.some((a) => a.kriterien[k.schluessel] != null)}
										<tr>
											<th scope="row">{k.name}</th>
											{#each g.angebote as a (a.angebotId)}
												<td>{kriteriumText(k, a.kriterien[k.schluessel])}</td>
											{/each}
										</tr>
									{/if}
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
				{#if g.ohneAngebot.length}
					<p class="small muted" style="margin: 0">
						Noch kein Angebot: {g.ohneAngebot.map((f) => f.firmaName).join(', ')}
					</p>
				{/if}
			</div>
		{/if}
	{/each}
</section>

<style>
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.gruppe + .gruppe {
		border-top: 1px solid var(--border);
		padding-top: 1rem;
	}
	.diagramm {
		margin: 0;
	}
	.zeilen {
		display: grid;
		gap: 0.35rem;
	}
	.zeile {
		display: grid;
		grid-template-columns: minmax(6rem, 11rem) 1fr minmax(7rem, max-content);
		align-items: center;
		gap: 0.75rem;
		color: var(--text);
		text-decoration: none;
		padding: 0.15rem 0.25rem;
		border-radius: var(--radius-sm);
	}
	.zeile:hover,
	.zeile:focus-visible {
		background: var(--bg-sunken);
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.9rem;
	}
	.spur {
		position: relative;
		height: 24px;
		border-left: 1px solid var(--border-strong, var(--border));
	}
	.balken {
		position: absolute;
		left: 0;
		top: 4px;
		bottom: 4px;
		background: var(--primary);
		/* eckig an der Basis, 4px rund am Datenende */
		border-radius: 0 4px 4px 0;
	}
	.budget {
		position: absolute;
		top: -3px;
		bottom: -3px;
		width: 0;
		border-left: 2px dashed var(--text-muted);
	}
	.wert {
		font-variant-numeric: tabular-nums;
		font-size: 0.9rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
		align-items: center;
	}
	.ueber {
		font-size: 0.8rem;
		color: var(--text);
	}
	.legende {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.4rem;
	}
	.budget-muster {
		display: inline-block;
		width: 0;
		height: 14px;
		border-left: 2px dashed var(--text-muted);
	}
	.vergleich td,
	.vergleich th {
		vertical-align: top;
	}
	.vergleich tbody th {
		font-weight: 500;
		color: var(--text-muted);
		white-space: nowrap;
	}
	.bester {
		background: var(--success-soft);
	}
	.ueber-budget {
		background: var(--danger-soft);
	}
	.unter-budget {
		background: var(--success-soft);
	}
	@media (max-width: 640px) {
		.zeile {
			grid-template-columns: 1fr;
			gap: 0.15rem;
		}
	}
</style>
