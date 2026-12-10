<script lang="ts">
	import FirmaFormular from '#lib/components/FirmaFormular.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let werte = $derived.by(() => {
		const w = form?.werte;
		if (!w) return { gewerkIds: data.vorauswahlGewerk ? [data.vorauswahlGewerk] : [] };
		const ids = w.gewerkIds;
		return {
			name: w.name as string,
			anschrift: w.anschrift as string,
			website: w.website as string,
			telefon: w.telefon as string,
			domains: w.domains as string,
			bewertung: w.bewertung ? Number(w.bewertung) : null,
			favorit: w.favorit === 'on',
			gewerkIds: (Array.isArray(ids) ? ids : ids ? [ids] : []).map(Number)
		};
	});
</script>

<svelte:head><title>Firma anlegen – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/firmen" class="small">← Firmen</a>
		<h1>Firma anlegen</h1>
	</div>
</div>

<form method="POST" class="card stack" style="max-width: 820px">
	{#if form?.duplikate?.length}
		<div class="alert alert-warning">
			<strong>Mögliche Duplikate gefunden:</strong>
			<ul>
				{#each form.duplikate as d (d.id)}
					<li><a href="/firmen/{d.id}" target="_blank">{d.name}</a> – {d.grund}</li>
				{/each}
			</ul>
			<label class="check">
				<input type="checkbox" name="bestaetigt" /> Trotzdem als neue Firma anlegen
			</label>
		</div>
	{/if}
	<FirmaFormular
		gewerke={data.gewerke}
		{werte}
		fehler={(form?.fehler ?? {}) as Record<string, string>}
	/>
	<p class="small muted" style="margin: 0">Ansprechpartner fügst du nach dem Anlegen hinzu.</p>
	<div class="form-actions">
		<button class="btn btn-primary">Firma anlegen</button>
		<a class="btn" href="/firmen">Abbrechen</a>
	</div>
</form>
