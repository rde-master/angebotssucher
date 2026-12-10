<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { datumZeit } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function filter(art: 'bereich' | 'stufe', wert: string) {
		const b = art === 'bereich' ? wert : (data.bereich ?? '');
		const s = art === 'stufe' ? wert : (data.stufe ?? '');
		void goto(`?bereich=${encodeURIComponent(b)}&stufe=${encodeURIComponent(s)}`, {
			replace: true,
			reset: false
		});
	}
</script>

<svelte:head><title>Fehlerprotokoll – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Fehlerprotokoll</h1>
		<p class="sub">
			Fehler und Warnungen der letzten 90 Tage. Passwörter und Tokens werden nie protokolliert.
		</p>
	</div>
	<form method="POST" action="?/leeren" use:enhance>
		<button
			class="btn btn-danger"
			onclick={(e) => {
				if (!confirm('Protokoll leeren?')) e.preventDefault();
			}}
		>
			Protokoll leeren
		</button>
	</form>
</div>

<div class="row" style="margin-bottom: 1rem">
	<select
		aria-label="Bereich"
		style="width: auto"
		value={data.bereich ?? ''}
		onchange={(e) => filter('bereich', e.currentTarget.value)}
	>
		<option value="">Alle Bereiche</option>
		{#each data.bereiche as b (b.wert)}<option value={b.wert}>{b.label}</option>{/each}
	</select>
	<select
		aria-label="Stufe"
		style="width: auto"
		value={data.stufe ?? ''}
		onchange={(e) => filter('stufe', e.currentTarget.value)}
	>
		<option value="">Fehler und Warnungen</option>
		<option value="fehler">Nur Fehler</option>
		<option value="warnung">Nur Warnungen</option>
	</select>
</div>

<div class="card card-flush">
	{#if data.eintraege.length === 0}
		<div class="empty">Keine Einträge. 👍</div>
	{:else}
		<ul class="list protokoll">
			{#each data.eintraege as e (e.id)}
				<li>
					<details>
						<summary>
							<span
								class="badge"
								class:badge-danger={e.stufe === 'fehler'}
								class:badge-warning={e.stufe === 'warnung'}
							>
								{e.stufe === 'fehler' ? 'Fehler' : 'Warnung'}
							</span>
							<span class="small muted nowrap">{datumZeit(e.zeit)}</span>
							<span class="badge">
								{data.bereiche.find((b) => b.wert === e.bereich)?.label ?? e.bereich}
							</span>
							<span>{e.meldung}</span>
						</summary>
						{#if e.details}<pre>{e.details}</pre>{:else}<p class="small muted">
								Keine Details.
							</p>{/if}
					</details>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.protokoll li {
		padding: 0.5rem 1rem;
	}
	summary {
		cursor: pointer;
		display: flex;
		gap: 0.5rem;
		align-items: center;
		flex-wrap: wrap;
	}
	pre {
		white-space: pre-wrap;
		background: var(--bg-sunken);
		padding: 0.6rem;
		border-radius: var(--radius-sm);
		font-size: 0.82rem;
		margin: 0.5rem 0 0;
	}
</style>
