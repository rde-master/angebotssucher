<script lang="ts">
	import { goto } from '$app/navigation';
	import { kontaktName } from '#lib/kontakt.js';
	import { sterne } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let form: HTMLFormElement | undefined = $state();
	let timer: ReturnType<typeof setTimeout> | undefined;

	function absenden() {
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (!form) return;
			const teile: string[] = [];
			for (const [k, v] of new FormData(form)) {
				if (typeof v === 'string' && v) teile.push(`${k}=${encodeURIComponent(v)}`);
			}
			void goto(`?${teile.join('&')}`, { reset: false, replace: true });
		}, 250);
	}
</script>

<svelte:head><title>Firmen – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Firmen</h1>
		<p class="sub">{data.firmen.length} Firma/Firmen</p>
	</div>
	<a class="btn btn-primary" href="/firmen/neu">+ Firma anlegen</a>
</div>

<form class="filter card" bind:this={form} oninput={absenden} onsubmit={(e) => e.preventDefault()}>
	<input
		type="search"
		name="q"
		placeholder="Name, Ansprechpartner, E-Mail, Domain …"
		aria-label="Firmen durchsuchen"
		value={data.filter.suche}
	/>
	<select name="gewerk" aria-label="Gewerk">
		<option value="">Alle Gewerke</option>
		{#each data.gewerke as g (g.id)}
			<option value={g.id} selected={data.filter.gewerkId === g.id}>{g.name}</option>
		{/each}
	</select>
	<select name="bewertung" aria-label="Mindestbewertung">
		<option value="">Jede Bewertung</option>
		{#each [5, 4, 3, 2] as n (n)}
			<option value={n} selected={data.filter.minBewertung === n}>ab {n} ★</option>
		{/each}
	</select>
	<label class="check">
		<input type="checkbox" name="favorit" value="1" checked={data.filter.favorit} /> Nur Favoriten
	</label>
</form>

<div class="card card-flush">
	<div class="table-wrap">
		<table>
			<thead>
				<tr>
					<th scope="col">Firma</th>
					<th scope="col" class="nur-breit">Gewerke</th>
					<th scope="col">Ansprechpartner</th>
					<th scope="col" class="nur-breit">Bewertung</th>
					<th scope="col" class="num nur-breit">Projekte</th>
				</tr>
			</thead>
			<tbody>
				{#each data.firmen as f (f.id)}
					<tr>
						<td>
							<a href="/firmen/{f.id}"><strong>{f.name}</strong></a>
							{#if f.favorit}<span title="Favorit" role="img" aria-label="Favorit" class="stars">
									♥
								</span>{/if}
							{#if f.domains.length}<div class="small faint">{f.domains.join(', ')}</div>{/if}
						</td>
						<td class="nur-breit">
							<div class="row" style="gap: 0.25rem">
								{#each f.gewerke as g (g.id)}<span class="badge">{g.name}</span>{/each}
							</div>
						</td>
						<td>
							{#if f.hauptkontakt}
								<div>{kontaktName(f.hauptkontakt) || '–'}</div>
								{#if f.hauptkontakt.email}<div class="small muted umbruch">
										{f.hauptkontakt.email}
									</div>{/if}
							{:else}<span class="faint">–</span>{/if}
						</td>
						<td class="nur-breit">
							<span class="stars" role="img" aria-label="{f.bewertung ?? 0} von 5 Sternen">
								{sterne(f.bewertung)}
							</span>
						</td>
						<td class="num nur-breit">{f.projekte}</td>
					</tr>
				{:else}
					<tr>
						<td colspan="5" class="empty">
							Keine Firmen gefunden. <a href="/firmen/neu">Jetzt eine Firma anlegen</a>.
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>

<style>
	.umbruch {
		overflow-wrap: anywhere;
	}
	.filter {
		display: grid;
		grid-template-columns: 2fr 1fr 1fr auto;
		gap: 0.75rem;
		align-items: center;
		margin-bottom: 1rem;
	}
	@media (max-width: 800px) {
		.filter {
			grid-template-columns: 1fr 1fr;
		}
		.filter input[type='search'] {
			grid-column: 1 / -1;
		}
	}
</style>
