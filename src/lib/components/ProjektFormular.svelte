<script lang="ts">
	import { betragEingabe } from '#lib/format.js';

	type Werte = {
		titel?: string;
		beschreibung?: string | null;
		adresse?: string | null;
		antwortfrist?: string | null;
		budgetCent?: number | null;
	};
	let { werte = {}, fehler = {} }: { werte?: Werte; fehler?: Record<string, string> } = $props();
</script>

<div class="stack">
	<div class="field">
		<label for="titel">Titel</label>
		<input
			id="titel"
			name="titel"
			required
			placeholder="z. B. Dachsanierung 2027"
			value={werte.titel ?? ''}
		/>
		{#if fehler.titel}<span class="hint" style="color: var(--danger)">{fehler.titel}</span>{/if}
	</div>
	<div class="field">
		<label for="beschreibung">Beschreibung <span class="hint">Markdown möglich</span></label>
		<textarea id="beschreibung" name="beschreibung" rows="5">{werte.beschreibung ?? ''}</textarea>
	</div>
	<div class="field">
		<label for="adresse">Adresse / Objekt</label>
		<textarea id="adresse" name="adresse" rows="2">{werte.adresse ?? ''}</textarea>
	</div>
	<div class="field-row">
		<div class="field">
			<label for="antwortfrist">Antwortfrist</label>
			<input id="antwortfrist" name="antwortfrist" type="date" value={werte.antwortfrist ?? ''} />
			{#if fehler.antwortfrist}<span class="hint" style="color: var(--danger)">
					{fehler.antwortfrist}
				</span>{/if}
		</div>
		<div class="field">
			<label for="budget">Budget gesamt (brutto, €) <span class="hint">optional</span></label>
			<input
				id="budget"
				name="budget"
				inputmode="decimal"
				placeholder="z. B. 45.000"
				value={betragEingabe(werte.budgetCent)}
			/>
			{#if fehler.budget}<span class="hint" style="color: var(--danger)">{fehler.budget}</span>{/if}
		</div>
	</div>
</div>
