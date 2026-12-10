<script lang="ts">
	import { enhance } from '$app/forms';
	import { datum, heute } from '#lib/format.js';

	type A = { id: number; text: string; faelligAm: string | null; erledigt: boolean };
	let { aufgaben }: { aufgaben: A[] } = $props();
	let zeigeErledigte = $state(false);
	const h = heute();
	let offene = $derived(aufgaben.filter((a) => !a.erledigt));
	let erledigte = $derived(aufgaben.filter((a) => a.erledigt));
</script>

<section class="card">
	<div class="row-between">
		<h2>Aufgaben</h2>
		<span class="badge">{offene.length} offen</span>
	</div>
	<form method="POST" action="?/aufgabeAnlegen" class="neu" use:enhance>
		<input
			name="text"
			placeholder="Neue Aufgabe, z. B. Pläne beim Architekten holen"
			aria-label="Neue Aufgabe"
			required
		/>
		<input name="faelligAm" type="date" aria-label="Fällig am" />
		<button class="btn btn-sm">Hinzufügen</button>
	</form>
	<ul class="list">
		{#each zeigeErledigte ? [...offene, ...erledigte] : offene as a (a.id)}
			<li class="aufgabe" class:erledigt={a.erledigt}>
				<form method="POST" action="?/aufgabeErledigt" use:enhance>
					<input type="hidden" name="id" value={a.id} />
					<input type="hidden" name="erledigt" value={a.erledigt ? '0' : '1'} />
					<button
						class="haken"
						aria-label={a.erledigt ? 'Als offen markieren' : 'Als erledigt markieren'}
					>
						{a.erledigt ? '☑' : '☐'}
					</button>
				</form>
				<span class="text">{a.text}</span>
				{#if a.faelligAm}
					<span
						class="badge"
						class:badge-danger={!a.erledigt && a.faelligAm < h}
						class:badge-warning={!a.erledigt && a.faelligAm === h}
					>
						{datum(a.faelligAm)}
					</span>
				{/if}
				<form method="POST" action="?/aufgabeLoeschen" use:enhance>
					<input type="hidden" name="id" value={a.id} />
					<button class="btn btn-ghost btn-sm" aria-label="Aufgabe löschen" title="Löschen">
						✕
					</button>
				</form>
			</li>
		{:else}
			<li class="muted small">Keine offenen Aufgaben.</li>
		{/each}
	</ul>
	{#if erledigte.length}
		<button class="link-btn small" onclick={() => (zeigeErledigte = !zeigeErledigte)}>
			{zeigeErledigte ? 'Erledigte ausblenden' : `${erledigte.length} erledigte anzeigen`}
		</button>
	{/if}
</section>

<style>
	.neu {
		display: grid;
		grid-template-columns: 1fr auto auto;
		gap: 0.5rem;
		margin-bottom: 0.5rem;
	}
	.aufgabe {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.text {
		flex: 1;
	}
	.erledigt .text {
		text-decoration: line-through;
		color: var(--text-faint);
	}
	.haken {
		background: none;
		border: none;
		font-size: 1.2rem;
		cursor: pointer;
		color: var(--text-muted);
		padding: 0;
	}
	@media (max-width: 600px) {
		.neu {
			grid-template-columns: 1fr auto;
		}
		.neu input[name='text'] {
			grid-column: 1 / -1;
		}
	}
</style>
