<script lang="ts">
	/** Eingabefelder für ein Angebot (innerhalb eines Formulars). */
	import { betragEingabe } from '#lib/format.js';

	type Werte = {
		bezeichnung?: string | null;
		bruttoCent?: number | null;
		nettoCent?: number | null;
		mwstCent?: number | null;
		gueltigBis?: string | null;
		datum?: string | null;
	};
	let {
		werte = {},
		fehler = {},
		mitStatus = true,
		id = 'angebot'
	}: {
		werte?: Werte;
		fehler?: Record<string, string>;
		mitStatus?: boolean;
		id?: string;
	} = $props();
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
{#if mitStatus}
	<label class="check">
		<input type="checkbox" name="statusSetzen" checked /> Status auf „Angebot liegt vor“ setzen
	</label>
{/if}
