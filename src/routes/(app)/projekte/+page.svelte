<script lang="ts">
	import { datum, euro } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const tabs = [
		{ wert: 'aktiv', label: 'Aktiv' },
		{ wert: 'abgeschlossen', label: 'Abgeschlossen' },
		{ wert: 'archiviert', label: 'Archiviert' },
		{ wert: 'alle', label: 'Alle' }
	];
</script>

<svelte:head><title>Projekte – Angebotssucher</title></svelte:head>

<div class="page-header">
	<h1>Projekte</h1>
	<a class="btn btn-primary" href="/projekte/neu">+ Projekt anlegen</a>
</div>

<nav class="tabs" aria-label="Projektstatus">
	{#each tabs as t (t.wert)}
		<a href="?status={t.wert}" aria-current={data.status === t.wert ? 'page' : undefined}>
			{t.label}
		</a>
	{/each}
</nav>

{#if data.projekte.length === 0}
	<div class="card empty">
		Keine Projekte in dieser Ansicht. <a href="/projekte/neu">Neues Projekt anlegen</a>
	</div>
{:else}
	<div class="grid">
		{#each data.projekte as p (p.id)}
			<a class="card projekt" href="/projekte/{p.id}">
				<div class="row-between">
					<h2>{p.titel}</h2>
					{#if p.status !== 'aktiv'}<span class="badge">{p.status}</span>{/if}
				</div>
				{#if p.adresse}<div class="small muted">{p.adresse}</div>{/if}
				<div class="zahlen">
					<div><strong>{p.firmen}</strong> <span class="muted">Firmen</span></div>
					<div><strong>{p.angefragt}</strong> <span class="muted">angefragt</span></div>
					<div><strong>{p.geantwortet}</strong> <span class="muted">geantwortet</span></div>
				</div>
				{#if p.firmen > 0}
					<div
						class="fortschritt"
						aria-label="{p.geantwortet} von {p.firmen} Firmen haben geantwortet"
					>
						<div style="width: {Math.round((p.geantwortet / p.firmen) * 100)}%"></div>
					</div>
				{/if}
				<div class="small muted row">
					{#if p.antwortfrist}<span>Frist: {datum(p.antwortfrist)}</span>{/if}
					{#if p.budgetCent !== null}<span>Budget: {euro(p.budgetCent, true)}</span>{/if}
				</div>
			</a>
		{/each}
	</div>
{/if}

<style>
	.projekt {
		color: inherit;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.projekt:hover {
		text-decoration: none;
		border-color: var(--primary);
	}
	.projekt h2 {
		margin: 0;
	}
	.zahlen {
		display: flex;
		gap: 1rem;
		flex-wrap: wrap;
	}
	.fortschritt {
		height: 6px;
		background: var(--bg-sunken);
		border-radius: 3px;
		overflow: hidden;
	}
	.fortschritt div {
		height: 100%;
		background: var(--primary);
	}
</style>
