<script lang="ts">
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Anmelden – Angebotssucher</title></svelte:head>

<h1 class="visually-hidden">Anmelden</h1>
<form method="POST" class="stack">
	{#if form?.fehler}
		<div class="alert alert-danger" role="alert">{form.fehler}</div>
	{/if}
	<div class="field">
		<label for="benutzername">Benutzername</label>
		<!-- svelte-ignore a11y_autofocus -->
		<input
			id="benutzername"
			name="benutzername"
			autocomplete="username"
			required
			autofocus
			value={form?.benutzername ?? ''}
		/>
	</div>
	<div class="field">
		<label for="passwort">Passwort</label>
		<input id="passwort" name="passwort" type="password" autocomplete="current-password" required />
	</div>
	<button class="btn btn-primary" type="submit">Anmelden</button>
</form>
