<script lang="ts">
	import ProjektFormular from '#lib/components/ProjektFormular.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let werte = $derived((form?.werte ?? {}) as Record<string, string>);
</script>

<svelte:head><title>Projekt anlegen – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/projekte" class="small">← Projekte</a>
		<h1>Projekt anlegen</h1>
	</div>
</div>

<form method="POST" class="card stack" style="max-width: 820px">
	<ProjektFormular
		werte={{ ...werte, budgetCent: null }}
		fehler={(form?.fehler ?? {}) as Record<string, string>}
	/>
	<div class="form-actions">
		<button class="btn btn-primary">Projekt anlegen</button>
		<a class="btn" href="/projekte">Abbrechen</a>
	</div>
</form>
