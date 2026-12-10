<script lang="ts">
	import { enhance } from '$app/forms';
	import ZuordnenFormular from '#lib/components/ZuordnenFormular.svelte';
	import { datumZeit, relativ } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let ruftAb = $state(false);
</script>

<svelte:head><title>Eingang</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Eingang zum Zuordnen</h1>
		<p class="sub">
			Antworten auf Mails aus der App, deren Absender keiner Firma eindeutig zugeordnet werden
			konnte.
		</p>
	</div>
	<div class="row">
		{#if data.letzterAbruf}<span class="small muted">
				Zuletzt abgerufen {relativ(data.letzterAbruf)}
			</span>{/if}
		<form
			method="POST"
			action="?/abrufen"
			use:enhance={() => {
				ruftAb = true;
				return async ({ update }) => {
					await update();
					ruftAb = false;
				};
			}}
		>
			<button class="btn" disabled={ruftAb || !data.imapBereit}>
				{ruftAb ? 'Wird abgerufen …' : 'Jetzt abrufen'}
			</button>
		</form>
	</div>
</div>

{#if !data.imapBereit}
	<div class="alert alert-warning" style="margin-bottom: 1rem">
		Das Postfach ist noch nicht eingerichtet. <a href="/einstellungen/postfach">Jetzt einrichten</a>
	</div>
{/if}
{#if form && 'fehler' in form && form.fehler}
	<div class="alert alert-danger" role="alert" style="margin-bottom: 1rem">{form.fehler}</div>
{/if}
{#if form && 'meldung' in form && form.meldung}
	<div class="alert alert-success" role="status" style="margin-bottom: 1rem">{form.meldung}</div>
{/if}

{#if data.mails.length === 0}
	<div class="card empty">Keine Mails zum Zuordnen.</div>
{:else}
	<ul class="liste">
		{#each data.mails as m (m.id)}
			<li class="card stack-sm">
				<div class="row-between">
					<div>
						<a href="/mails/{m.id}"><strong>{m.betreff || '(ohne Betreff)'}</strong></a>
						<div class="small muted">
							{m.vonName ? `${m.vonName} <${m.von}>` : m.von} · {datumZeit(m.datum)}
						</div>
					</div>
					<form method="POST" action="?/ignorieren" use:enhance>
						<input type="hidden" name="mailId" value={m.id} />
						<button class="btn btn-ghost btn-sm">Ignorieren</button>
					</form>
				</div>
				{#if m.vorschau}<p class="small vorschau">{m.vorschau}</p>{/if}
				<ZuordnenFormular
					ziele={data.ziele}
					vorschlag={m.vorschlag}
					firmaId={m.firmaId}
					absender={m.von}
					mailId={m.id}
					id="zuordnen-{m.id}"
				/>
			</li>
		{/each}
	</ul>
{/if}

<style>
	.liste {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}
	.vorschau {
		margin: 0;
		color: var(--text-muted);
	}
</style>
