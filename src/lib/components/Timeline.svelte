<script lang="ts">
	import { datumZeit, relativ } from '#lib/format.js';

	type Eintrag = {
		id: number;
		typ: string;
		text: string;
		quelle: string;
		erstelltAm: string;
		projektId: number | null;
		projektTitel: string | null;
		projektFirmaId: number | null;
	};
	let { eintraege, mitProjekt = false }: { eintraege: Eintrag[]; mitProjekt?: boolean } = $props();

	const symbole: Record<string, string> = {
		'mail-aus': '↗',
		'mail-ein': '↙',
		notiz: '✎',
		status: '●',
		aufgabe: '☑',
		termin: '◷',
		angebot: '€',
		firma: '⌂',
		kontakt: '☺',
		projekt: '▣',
		'projekt-firma': '+',
		rueckfrage: '?',
		unzustellbar: '⚠'
	};
</script>

{#if eintraege.length === 0}
	<p class="muted small">Noch keine Aktivitäten.</p>
{:else}
	<ol class="timeline">
		{#each eintraege as e (e.id)}
			<li>
				<span class="symbol" aria-hidden="true">{symbole[e.typ] ?? '•'}</span>
				<div class="body">
					<div>
						{#if e.projektFirmaId && e.projektId}
							<a href="/projekte/{e.projektId}/firmen/{e.projektFirmaId}">{e.text}</a>
						{:else}
							{e.text}
						{/if}
						{#if e.quelle === 'ki'}<span class="badge badge-primary">über KI</span>{/if}
						{#if e.quelle === 'api'}<span class="badge">über API</span>{/if}
					</div>
					<div class="small faint">
						<time datetime={e.erstelltAm} title={datumZeit(e.erstelltAm)}>
							{relativ(e.erstelltAm)}
						</time>
						{#if mitProjekt && e.projektTitel}
							· <a href="/projekte/{e.projektId}">{e.projektTitel}</a>{/if}
					</div>
				</div>
			</li>
		{/each}
	</ol>
{/if}

<style>
	.timeline {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		gap: 0.6rem;
		padding: 0.45rem 0;
		border-bottom: 1px solid var(--border);
	}
	li:last-child {
		border-bottom: none;
	}
	.symbol {
		flex: 0 0 1.6rem;
		height: 1.6rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--bg-sunken);
		color: var(--text-muted);
		font-size: 0.85rem;
	}
	.body {
		min-width: 0;
		overflow-wrap: anywhere;
	}
</style>
