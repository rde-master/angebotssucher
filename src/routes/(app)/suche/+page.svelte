<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.q ? `Suche: ${data.q}` : 'Suche'}</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Suche</h1>
		<p class="sub">
			Durchsucht Firmen, Kontakte, Projekte, Mails, Notizen und den Text von PDF-Dateien.
		</p>
	</div>
</div>

<form class="suchzeile" method="GET" role="search">
	<label class="visually-hidden" for="suche-q">Suchbegriff</label>
	<input id="suche-q" type="search" name="q" value={data.q} placeholder="z. B. Dachrinne" />
	<button class="btn btn-primary" type="submit">Suchen</button>
</form>

{#if data.q}
	<p class="muted" role="status">
		{#if data.anzahl === 0}
			Keine Treffer für „{data.q}“.
		{:else}
			{data.anzahl}
			Treffer für „{data.q}“{data.anzahl >= 120 ? ' (nur die besten 120 angezeigt)' : ''}.
		{/if}
	</p>
{/if}

{#if data.gruppen.length > 1}
	<nav class="sprung" aria-label="Trefferarten">
		{#each data.gruppen as g (g.typ)}
			<a href="#treffer-{g.typ}">{g.label} <span class="badge">{g.treffer.length}</span></a>
		{/each}
	</nav>
{/if}

{#each data.gruppen as g (g.typ)}
	<section class="card gruppe" id="treffer-{g.typ}" aria-labelledby="titel-{g.typ}">
		<h2 id="titel-{g.typ}">{g.label}</h2>
		<ul class="treffer">
			{#each g.treffer as t (t.typ + ':' + t.ref)}
				<li>
					<!-- titel und ausschnitt sind serverseitig escaped, nur <mark> ist HTML -->
					<!-- eslint-disable svelte/no-at-html-tags -->
					<a href={t.href}>{@html t.titel}</a>
					{#if t.untertitel}<span class="small muted"> · {t.untertitel}</span>{/if}
					{#if t.ausschnitt}<p class="ausschnitt small">{@html t.ausschnitt}</p>{/if}
					<!-- eslint-enable svelte/no-at-html-tags -->
				</li>
			{/each}
		</ul>
	</section>
{/each}

<style>
	.suchzeile {
		display: flex;
		gap: 0.5rem;
		max-width: 40rem;
		margin-bottom: 1rem;
	}
	.suchzeile input {
		flex: 1;
	}
	.sprung {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 1rem;
	}
	.gruppe {
		margin-bottom: 1rem;
	}
	.gruppe h2 {
		font-size: 1.05rem;
		margin: 0 0 0.5rem;
	}
	.treffer {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.ausschnitt {
		margin: 0.15rem 0 0;
		color: var(--text-muted);
	}
	.treffer :global(mark) {
		background: light-dark(#fff1a8, #5c4b00);
		color: var(--text);
		border-radius: 2px;
		padding: 0 1px;
	}
</style>
