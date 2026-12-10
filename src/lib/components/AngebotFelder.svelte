<script lang="ts">
	/** Eingabefelder für ein Angebot (innerhalb eines Formulars). */
	import { betragEingabe } from '#lib/format.js';
	import SterneEingabe from './SterneEingabe.svelte';

	type Kriterium = {
		schluessel: string;
		name: string;
		typ: 'text' | 'zahl' | 'datum' | 'bewertung';
	};

	type Werte = {
		bezeichnung?: string | null;
		bruttoCent?: number | null;
		nettoCent?: number | null;
		mwstCent?: number | null;
		gueltigBis?: string | null;
		datum?: string | null;
		kriterien?: Record<string, string | number | null>;
	};
	let {
		werte = {},
		fehler = {},
		mitStatus = true,
		kriterien = [],
		id = 'angebot'
	}: {
		werte?: Werte;
		fehler?: Record<string, string>;
		mitStatus?: boolean;
		/** Weitere Kriterien (aus den Einstellungen) */
		kriterien?: Kriterium[];
		id?: string;
	} = $props();
	const wert = (k: Kriterium) => werte.kriterien?.[k.schluessel] ?? null;
</script>

<div class="field">
	<label for="{id}-bezeichnung">Bezeichnung</label>
	<input
		id="{id}-bezeichnung"
		name="bezeichnung"
		value={werte.bezeichnung ?? ''}
		placeholder="z. B. Angebot Nr. 4711"
	/>
</div>
<div class="grid-3">
	<div class="field">
		<label for="{id}-brutto">Betrag brutto (€)</label>
		<input
			id="{id}-brutto"
			name="brutto"
			inputmode="decimal"
			required
			value={betragEingabe(werte.bruttoCent)}
			aria-invalid={!!fehler.brutto}
		/>
		{#if fehler.brutto}<span class="error">{fehler.brutto}</span>{/if}
	</div>
	<div class="field">
		<label for="{id}-netto">netto <span class="hint">optional</span></label>
		<input
			id="{id}-netto"
			name="netto"
			inputmode="decimal"
			value={betragEingabe(werte.nettoCent)}
		/>
	</div>
	<div class="field">
		<label for="{id}-mwst">MwSt. <span class="hint">optional</span></label>
		<input id="{id}-mwst" name="mwst" inputmode="decimal" value={betragEingabe(werte.mwstCent)} />
	</div>
</div>
<div class="grid-2">
	<div class="field">
		<label for="{id}-datum">Datum des Angebots</label>
		<input id="{id}-datum" name="datum" type="date" value={werte.datum ?? ''} />
	</div>
	<div class="field">
		<label for="{id}-gueltig">Gültig bis</label>
		<input id="{id}-gueltig" name="gueltigBis" type="date" value={werte.gueltigBis ?? ''} />
	</div>
</div>
{#if kriterien.length}
	<details class="kriterien" open={kriterien.some((k) => wert(k) !== null && wert(k) !== '')}>
		<summary>Weitere Kriterien</summary>
		<div class="grid-2" style="margin-top: 0.5rem">
			{#each kriterien as k (k.schluessel)}
				<div class="field">
					{#if k.typ === 'bewertung'}
						<span class="label">{k.name}</span>
						<SterneEingabe
							name="k_{k.schluessel}"
							wert={typeof wert(k) === 'number' ? (wert(k) as number) : null}
							label={k.name}
						/>
					{:else}
						<label for="{id}-k-{k.schluessel}">{k.name}</label>
						<input
							id="{id}-k-{k.schluessel}"
							name="k_{k.schluessel}"
							type={k.typ === 'datum' ? 'date' : k.typ === 'zahl' ? 'number' : 'text'}
							step={k.typ === 'zahl' ? 'any' : undefined}
							value={wert(k) ?? ''}
						/>
					{/if}
				</div>
			{/each}
		</div>
	</details>
{/if}
{#if mitStatus}
	<label class="check">
		<input type="checkbox" name="statusSetzen" checked /> Status auf „Angebot liegt vor“ setzen
	</label>
{/if}

<style>
	.kriterien summary {
		cursor: pointer;
		font-weight: 500;
	}
	.label {
		font-weight: 500;
		font-size: 0.9rem;
	}
</style>
