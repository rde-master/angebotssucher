<script lang="ts">
	import { enhance } from '$app/forms';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const rollen: Record<string, string> = {
		vorgemerkt: 'Startstatus für neue Firmen',
		angefragt: 'wird nach dem Versand gesetzt',
		antwort: 'wird bei der ersten Antwort gesetzt',
		angebot: 'bei „Als Angebot markieren“',
		abgesagt: 'Firma hat abgesagt',
		abgelehnt: 'von mir abgelehnt',
		beauftragt: 'beauftragt'
	};
</script>

<svelte:head><title>Status – Einstellungen</title></svelte:head>

<section class="card">
	<h2>Status für Firmen im Projekt</h2>
	<p class="small muted">
		Reihenfolge, Namen und Farben sind frei wählbar. Automatische Wechsel (z. B. „Angefragt“ nach
		dem Versand) greifen nur, wenn der aktuelle Status in der Reihenfolge davor steht. „Gilt als
		abgeschlossen“ blendet Firmen bei Erinnerungen aus.
	</p>
	{#if form && 'fehler' in form && typeof form.fehler === 'string'}<div class="alert alert-danger">
			{form.fehler}
		</div>{/if}

	<ul class="list">
		{#each data.status as s, i (s.id)}
			<li class="stack-sm">
				<form method="POST" action="?/speichern" class="zeile" use:enhance>
					<input type="hidden" name="id" value={s.id} />
					<input type="color" name="farbe" value={s.farbe} aria-label="Farbe" />
					<input name="name" value={s.name} aria-label="Name" required />
					<label class="check small">
						<input type="checkbox" name="abgeschlossen" checked={s.abgeschlossen} /> gilt als abgeschlossen
					</label>
					<button class="btn btn-sm">Speichern</button>
				</form>
				<div class="row small">
					<StatusBadge name={s.name} farbe={s.farbe} />
					{#if s.rolle}<span class="muted">Automatik: {rollen[s.rolle]}</span>{/if}
					<span class="muted">· {s.verwendet}× verwendet</span>
					<span class="spacer"></span>
					<form method="POST" action="?/verschieben" use:enhance>
						<input type="hidden" name="id" value={s.id} />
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
							disabled={i === data.status.length - 1}
							aria-label="Nach unten"
						>
							↓
						</button>
					</form>
					<form method="POST" action="?/loeschen" class="row" use:enhance>
						<input type="hidden" name="id" value={s.id} />
						{#if s.verwendet > 0}
							<select name="ersatzId" aria-label="Ersatzstatus" style="width: auto">
								{#each data.status.filter((x) => x.id !== s.id) as x (x.id)}<option value={x.id}>
										→ {x.name}
									</option>{/each}
							</select>
						{/if}
						<button
							class="btn btn-sm btn-danger"
							onclick={(e) => {
								if (!confirm(`Status „${s.name}“ löschen?`)) e.preventDefault();
							}}
						>
							Löschen
						</button>
					</form>
				</div>
			</li>
		{/each}
	</ul>

	<h3 style="margin-top: 1.5rem">Neuer Status</h3>
	<form method="POST" action="?/speichern" class="zeile" use:enhance>
		<input type="color" name="farbe" value="#0ea5e9" aria-label="Farbe" />
		<input name="name" placeholder="Name" aria-label="Name" required />
		<label class="check small">
			<input type="checkbox" name="abgeschlossen" /> gilt als abgeschlossen
		</label>
		<button class="btn btn-primary btn-sm">Hinzufügen</button>
	</form>
</section>

<style>
	.zeile {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		flex-wrap: wrap;
	}
	.zeile input[name='name'] {
		max-width: 260px;
	}
	input[type='color'] {
		width: 2.4rem;
		height: 2rem;
		padding: 0;
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-sm);
		background: none;
	}
</style>
