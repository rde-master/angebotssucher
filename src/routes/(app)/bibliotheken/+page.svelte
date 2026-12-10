<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let suche = $state('');
	let indirekteZeigen = $state(false);

	const passt = (name: string) => name.toLowerCase().includes(suche.trim().toLowerCase());
	let laufzeit = $derived(data.bibliotheken.laufzeit.filter((b) => passt(b.name)));
	let entwicklung = $derived(data.bibliotheken.entwicklung.filter((b) => passt(b.name)));
	let indirekt = $derived(data.bibliotheken.indirekt.filter((b) => passt(b.name)));
</script>

<svelte:head><title>Verwendete Bibliotheken – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Verwendete Bibliotheken</h1>
		<p class="sub">
			Automatisch beim Build aus <code>package-lock.json</code> erzeugt · Angebotssucher {__APP_VERSION__}
			· Node.js {data.umgebung.node} · SQLite {data.umgebung.sqlite}
		</p>
	</div>
</div>

<div class="row" style="margin-bottom: 1rem">
	<input
		type="search"
		placeholder="Bibliothek suchen …"
		aria-label="Bibliothek suchen"
		bind:value={suche}
		style="max-width: 320px"
	/>
	<label class="check">
		<input type="checkbox" bind:checked={indirekteZeigen} /> Indirekte Abhängigkeiten anzeigen ({data
			.bibliotheken.indirekt.length})
	</label>
</div>

{#snippet tabelle(titel: string, liste: typeof laufzeit)}
	<section class="card card-flush">
		<h2 style="padding: 0.9rem 1rem 0">{titel} <span class="badge">{liste.length}</span></h2>
		<div class="table-wrap">
			<table>
				<thead><tr><th>Name</th><th>Version</th><th>Lizenz</th></tr></thead>
				<tbody>
					{#each liste as b (b.name + b.version)}
						<tr>
							<td>
								<a href="https://www.npmjs.com/package/{b.name}" target="_blank" rel="noreferrer">
									{b.name}
								</a>
							</td>
							<td class="mono">{b.version}</td>
							<td>{b.lizenz}</td>
						</tr>
					{:else}
						<tr><td colspan="3" class="muted">Keine Treffer</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
{/snippet}

<div class="stack">
	{@render tabelle('Laufzeit', laufzeit)}
	{@render tabelle('Entwicklung', entwicklung)}
	{#if indirekteZeigen}
		{@render tabelle('Indirekte Abhängigkeiten', indirekt)}
	{/if}
</div>
