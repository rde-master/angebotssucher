<script lang="ts">
	import { enhance } from '$app/forms';
	import { dateigroesse } from '#lib/format.js';

	type D = { id: string; name: string; mime: string; groesse: number };
	let { anhaenge, fehler = null }: { anhaenge: D[]; fehler?: string | null } = $props();
	let laeuft = $state(false);
</script>

<section class="card">
	<h2>Projekt-Anhänge</h2>
	<p class="small muted">Pläne, Fotos usw. Sie lassen sich beim Versand an Anfragen anhängen.</p>
	{#if fehler}<div class="alert alert-danger">{fehler}</div>{/if}
	<ul class="list">
		{#each anhaenge as d (d.id)}
			<li class="row-between">
				<a href="/dateien/{d.id}" target="_blank">{d.name}</a>
				<div class="row">
					<span class="small muted">{dateigroesse(d.groesse)}</span>
					<form method="POST" action="?/anhangEntfernen" use:enhance>
						<input type="hidden" name="dateiId" value={d.id} />
						<button class="btn btn-ghost btn-sm" aria-label="{d.name} entfernen" title="Entfernen">
							✕
						</button>
					</form>
				</div>
			</li>
		{:else}
			<li class="muted small">Noch keine Anhänge.</li>
		{/each}
	</ul>
	<form
		method="POST"
		action="?/anhangHochladen"
		enctype="multipart/form-data"
		class="row"
		style="margin-top: 0.5rem"
		use:enhance={() => {
			laeuft = true;
			return async ({ update }) => {
				await update();
				laeuft = false;
			};
		}}
	>
		<input
			type="file"
			name="dateien"
			multiple
			aria-label="Dateien auswählen"
			style="flex: 1; min-width: 0"
		/>
		<button class="btn btn-sm" disabled={laeuft}>{laeuft ? 'Lädt …' : 'Hochladen'}</button>
	</form>
</section>
