<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Gewerke – Einstellungen</title></svelte:head>

<section class="card">
	<h2>Gewerke</h2>
	<p class="small muted">
		Gewerke ordnen Firmen und Anfragen zu. Der Preisvergleich erfolgt je Gewerk.
	</p>
	{#if form?.fehler}<div class="alert alert-danger">{form.fehler}</div>{/if}
	<form method="POST" action="?/anlegen" class="row" use:enhance style="margin-bottom: 1rem">
		<input
			name="name"
			placeholder="Neues Gewerk"
			aria-label="Neues Gewerk"
			required
			style="max-width: 300px"
		/>
		<button class="btn btn-primary">Hinzufügen</button>
	</form>
	<ul class="list">
		{#each data.gewerke as g, i (g.id)}
			<li class="zeile">
				<form method="POST" action="?/umbenennen" class="row" use:enhance style="flex: 1">
					<input type="hidden" name="id" value={g.id} />
					<input
						name="name"
						value={g.name}
						aria-label="Name des Gewerks"
						style="max-width: 300px"
					/>
					<button class="btn btn-sm">Umbenennen</button>
					<span class="small muted">{g.firmen} Firma/Firmen</span>
				</form>
				<div class="row">
					<form method="POST" action="?/verschieben" use:enhance>
						<input type="hidden" name="id" value={g.id} />
						<button
							class="btn btn-sm btn-ghost"
							name="richtung"
							value="hoch"
							disabled={i === 0}
							aria-label="Nach oben"
						>
							↑
						</button>
						<button
							class="btn btn-sm btn-ghost"
							name="richtung"
							value="runter"
							disabled={i === data.gewerke.length - 1}
							aria-label="Nach unten"
						>
							↓
						</button>
					</form>
					<form method="POST" action="?/loeschen" use:enhance>
						<input type="hidden" name="id" value={g.id} />
						<button
							class="btn btn-sm btn-danger"
							onclick={(e) => {
								if (
									!confirm(`Gewerk „${g.name}“ löschen? Es wird bei Firmen und Anfragen entfernt.`)
								)
									e.preventDefault();
							}}
						>
							Löschen
						</button>
					</form>
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.zeile {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		flex-wrap: wrap;
	}
</style>
