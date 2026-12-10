<script lang="ts">
	import { enhance } from '$app/forms';
	import { relativ } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let testet = $state(false);
	const fehler = $derived(
		form && 'fehler' in form ? (form.fehler as Record<string, string>) : undefined
	);
</script>

<svelte:head><title>Benachrichtigungen – Einstellungen</title></svelte:head>

<div class="stack">
	<section class="card stack">
		<h2>Pushover</h2>
		<p class="small muted" style="margin: 0">
			Push-Nachrichten aufs Handy über <a
				href="https://pushover.net"
				rel="noreferrer"
				target="_blank"
			>
				pushover.net
			</a>. Den User-Key zeigt die Pushover-Startseite, das API-Token entsteht unter „Create an
			Application“. Beide werden verschlüsselt gespeichert und nie wieder angezeigt.
		</p>
		{#if form && 'gespeichert' in form}
			<div class="alert alert-success" role="status">Gespeichert.</div>
		{/if}
		{#if form && 'zurueckgesetzt' in form}
			<div class="alert alert-success" role="status">Schlüssel entfernt.</div>
		{/if}
		{#if form && 'testOk' in form}
			<div class="alert alert-success" role="status">Testnachricht gesendet.</div>
		{/if}
		{#if form && 'testFehler' in form}
			<div class="alert alert-danger" role="alert">{form.testFehler}</div>
		{/if}
		{#if data.dienst.fehlermeldung && data.dienst.fehlversuche > 0}
			<div class="alert alert-warning" role="status">
				Letzter Versand fehlgeschlagen{data.dienst.fehlerSeit
					? ` (${relativ(data.dienst.fehlerSeit)})`
					: ''}: {data.dienst.fehlermeldung}
			</div>
		{/if}

		<form
			method="POST"
			action="?/speichern"
			class="stack"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
		>
			<div class="field-row">
				<div class="field">
					<label for="userKey">
						User-Key {#if data.userKeyGesetzt}<span class="hint">
								gespeichert – leer lassen zum Behalten
							</span>{/if}
					</label>
					<input
						id="userKey"
						name="userKey"
						autocomplete="off"
						spellcheck="false"
						placeholder={data.userKeyGesetzt ? '••••••••••' : ''}
						aria-invalid={!!fehler?.userKey}
					/>
					{#if fehler?.userKey}<p class="error">{fehler.userKey}</p>{/if}
				</div>
				<div class="field">
					<label for="apiToken">
						API-Token {#if data.apiTokenGesetzt}<span class="hint">
								gespeichert – leer lassen zum Behalten
							</span>{/if}
					</label>
					<input
						id="apiToken"
						name="apiToken"
						type="password"
						autocomplete="new-password"
						placeholder={data.apiTokenGesetzt ? '••••••••••' : ''}
						aria-invalid={!!fehler?.apiToken}
					/>
					{#if fehler?.apiToken}<p class="error">{fehler.apiToken}</p>{/if}
				</div>
			</div>

			<fieldset class="stack-sm">
				<legend>Benachrichtigen bei</legend>
				{#each data.artenListe as a (a.art)}
					<label class="check">
						<input type="checkbox" name="art_{a.art}" checked={data.arten[a.art]} />
						{a.label}
					</label>
				{/each}
			</fieldset>

			<div class="field" style="max-width: 14rem">
				<label for="uhrzeit">Uhrzeit der Zusammenfassung</label>
				<input
					id="uhrzeit"
					name="uhrzeit"
					type="time"
					value={data.uhrzeit}
					aria-invalid={!!fehler?.uhrzeit}
				/>
				{#if fehler?.uhrzeit}<p class="error">{fehler.uhrzeit}</p>{/if}
			</div>

			<div class="form-actions"><button class="btn btn-primary">Speichern</button></div>
		</form>

		<div class="row">
			<form
				method="POST"
				action="?/testen"
				use:enhance={() => {
					testet = true;
					return async ({ update }) => {
						await update();
						testet = false;
					};
				}}
			>
				<button class="btn" disabled={!data.eingerichtet || testet}>
					{testet ? 'Sende …' : 'Testnachricht senden'}
				</button>
			</form>
			{#if data.userKeyGesetzt || data.apiTokenGesetzt}
				<form method="POST" action="?/zuruecksetzen" use:enhance>
					<button
						class="btn btn-ghost"
						onclick={(e) => {
							if (!confirm('Gespeicherte Pushover-Schlüssel entfernen?')) e.preventDefault();
						}}
					>
						Schlüssel entfernen
					</button>
				</form>
			{/if}
		</div>
	</section>
</div>

<style>
	fieldset {
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 0.75rem 1rem;
		margin: 0;
	}
	legend {
		font-weight: 600;
		padding: 0 0.25rem;
	}
</style>
