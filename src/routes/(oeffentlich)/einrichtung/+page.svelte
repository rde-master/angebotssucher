<script lang="ts">
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Einrichtung – Angebotssucher</title></svelte:head>

<h1>Willkommen</h1>
<p class="muted">
	Lege deinen Zugang an. Die App hat genau einen Benutzer. Das Postfach und alles Weitere richtest
	du danach in den Einstellungen ein.
</p>
<form method="POST" class="stack">
	{#if form?.fehler}
		<div class="alert alert-danger" role="alert">{form.fehler}</div>
	{/if}
	<div class="field">
		<label for="benutzername">Benutzername</label>
		<input
			id="benutzername"
			name="benutzername"
			autocomplete="username"
			required
			minlength="3"
			value={form?.benutzername ?? ''}
		/>
	</div>
	<div class="field">
		<label for="passwort">Passwort <span class="hint">mindestens 10 Zeichen</span></label>
		<input
			id="passwort"
			name="passwort"
			type="password"
			autocomplete="new-password"
			required
			minlength="10"
		/>
	</div>
	<div class="field">
		<label for="passwort2">Passwort wiederholen</label>
		<input
			id="passwort2"
			name="passwort2"
			type="password"
			autocomplete="new-password"
			required
			minlength="10"
		/>
	</div>
	<button class="btn btn-primary" type="submit">Zugang anlegen</button>
</form>
