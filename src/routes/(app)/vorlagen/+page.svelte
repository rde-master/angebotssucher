<script lang="ts">
	import { enhance } from '$app/forms';
	import { datum } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Vorlagen – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Vorlagen</h1>
		<p class="sub">Betreff und Text mit Platzhaltern – je Firma wird eine eigene Mail erzeugt.</p>
	</div>
	<form method="POST" action="?/anlegen" class="row">
		<label class="visually-hidden" for="typ">Typ</label>
		<select id="typ" name="typ" style="width: auto">
			{#each Object.entries(data.typen) as [wert, label] (wert)}<option value={wert}>
					{label}
				</option>{/each}
		</select>
		<button class="btn btn-primary">+ Vorlage anlegen</button>
	</form>
</div>

<div class="card card-flush">
	<div class="table-wrap">
		<table>
			<thead>
				<tr><th>Name</th><th>Typ</th><th>Betreff</th><th>Anhänge</th><th>Geändert</th><th></th></tr>
			</thead>
			<tbody>
				{#each data.vorlagen as v (v.id)}
					<tr>
						<td>
							<a href="/vorlagen/{v.id}"><strong>{v.name}</strong></a>
							{#if v.unbekannt.length}<div class="small" style="color: var(--warning)">
									Unbekannte Platzhalter: {v.unbekannt.join(', ')}
								</div>{/if}
						</td>
						<td><span class="badge">{data.typen[v.typ]}</span></td>
						<td class="muted">{v.betreff}</td>
						<td class="num">{v.anhaenge || ''}</td>
						<td class="nowrap small muted">{datum(v.aktualisiertAm)}</td>
						<td>
							<form method="POST" action="?/duplizieren" use:enhance>
								<input type="hidden" name="id" value={v.id} />
								<button class="btn btn-sm">Duplizieren</button>
							</form>
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="6" class="empty">
							Noch keine Vorlagen. Lege oben eine Anfrage-Vorlage an.
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
