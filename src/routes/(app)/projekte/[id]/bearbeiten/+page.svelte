<script lang="ts">
	import ProjektFormular from '#lib/components/ProjektFormular.svelte';
	import { betragEingabe } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const p = $derived(data.projekt);
	let weitere = $state<number[]>([]);
	let zusatz = $state(0);
	let gewerkeMitBudget = $derived([
		...data.gewerke,
		...data.alleGewerke.filter(
			(g) => weitere.includes(g.id) && !data.gewerke.some((x) => x.id === g.id)
		)
	]);
</script>

<svelte:head><title>{p.titel} bearbeiten – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/projekte/{p.id}" class="small">← {p.titel}</a>
		<h1>Projekt bearbeiten</h1>
	</div>
</div>

<form method="POST" action="?/speichern" class="stack" style="max-width: 820px">
	<div class="card stack">
		<ProjektFormular werte={p} fehler={(form?.fehler ?? {}) as Record<string, string>} />
	</div>
	<fieldset class="card">
		<legend>Budget je Gewerk (brutto, €, optional)</legend>
		<p class="small muted">
			Der Preisvergleich zeigt je Angebot über/unter Budget. Gewerke erscheinen hier, sobald Firmen
			für sie angefragt werden.
		</p>
		<div class="field-row">
			{#each gewerkeMitBudget as g (g.id)}
				<div class="field">
					<label for="budget_{g.id}">{g.name}</label>
					<input
						id="budget_{g.id}"
						name="budget_{g.id}"
						inputmode="decimal"
						value={betragEingabe(data.budgets.find((b) => b.gewerkId === g.id)?.budgetCent)}
					/>
				</div>
			{/each}
		</div>
		<div class="row" style="margin-top: 0.75rem">
			<select bind:value={zusatz} aria-label="Weiteres Gewerk" style="max-width: 240px">
				<option value={0}>Weiteres Gewerk …</option>
				{#each data.alleGewerke.filter((g) => !gewerkeMitBudget.some((x) => x.id === g.id)) as g (g.id)}
					<option value={g.id}>{g.name}</option>
				{/each}
			</select>
			<button
				type="button"
				class="btn btn-sm"
				disabled={!zusatz}
				onclick={() => {
					weitere = [...weitere, zusatz];
					zusatz = 0;
				}}
			>
				Hinzufügen
			</button>
		</div>
	</fieldset>
	<div class="form-actions">
		<button class="btn btn-primary">Speichern</button>
		<a class="btn" href="/projekte/{p.id}">Abbrechen</a>
	</div>
</form>

<section class="card" style="max-width: 820px; margin-top: 1.5rem">
	<h2>Projekt löschen</h2>
	<p class="small muted">
		Löscht das Projekt mit allen Zuordnungen, Notizen, Aufgaben und dem Mailverlauf. Tipp: Statt zu
		löschen kannst du das Projekt archivieren.
	</p>
	<form method="POST" action="?/loeschen">
		<button
			class="btn btn-danger"
			onclick={(e) => {
				if (!confirm(`Projekt „${p.titel}“ endgültig löschen?`)) e.preventDefault();
			}}
		>
			Projekt löschen
		</button>
	</form>
</section>
