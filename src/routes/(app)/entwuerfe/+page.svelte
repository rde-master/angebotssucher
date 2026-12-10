<script lang="ts">
	import { enhance } from '$app/forms';
	import { datumZeit } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Entwürfe – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Entwürfe</h1>
		<p class="sub">Angefangene Anfragen und Antworten werden automatisch gespeichert.</p>
	</div>
</div>

<div class="card card-flush">
	<div class="table-wrap">
		<table>
			<thead>
				<tr><th>Betreff</th><th>Art</th><th>Projekt</th><th>Zuletzt bearbeitet</th><th></th></tr>
			</thead>
			<tbody>
				{#each data.entwuerfe as e (e.id)}
					<tr>
						<td>
							<a
								href={e.art === 'antwort' && e.antwortAufMailId
									? `/mails/${e.antwortAufMailId}/antworten?entwurf=${e.id}`
									: `/projekte/${e.projektId}/versand?entwurf=${e.id}`}
							>
								{e.betreff || '(ohne Betreff)'}
							</a>
						</td>
						<td>
							{e.art === 'antwort'
								? 'Antwort'
								: `Anfrage an ${e.projektFirmaIds.length} Firma/Firmen`}
						</td>
						<td>
							{#if e.projektId}<a href="/projekte/{e.projektId}">{e.projektTitel}</a>{/if}
						</td>
						<td class="small muted">{datumZeit(e.aktualisiertAm)}</td>
						<td>
							<form method="POST" action="?/loeschen" use:enhance>
								<input type="hidden" name="id" value={e.id} />
								<button
									class="btn btn-sm btn-danger"
									onclick={(ev) => {
										if (!confirm('Entwurf löschen?')) ev.preventDefault();
									}}
								>
									Löschen
								</button>
							</form>
						</td>
					</tr>
				{:else}
					<tr><td colspan="5" class="empty">Keine Entwürfe.</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
