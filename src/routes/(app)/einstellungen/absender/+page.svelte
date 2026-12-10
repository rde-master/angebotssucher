<script lang="ts">
	import { enhance } from '$app/forms';
	import Editor from '#lib/components/Editor.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let signatur = $derived(data.signatur);
</script>

<svelte:head><title>Absender & Signatur – Einstellungen</title></svelte:head>

<form
	method="POST"
	class="stack"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: false })}
>
	{#if form?.ok}<div class="alert alert-success">Gespeichert.</div>{/if}
	<section class="card stack">
		<h2>Eigene Absenderdaten</h2>
		<p class="small muted" style="margin: 0">
			Liefern die Platzhalter <code>{'{{mein_name}}'}</code>, <code>{'{{meine_adresse}}'}</code> und
			<code>{'{{mein_telefon}}'}</code>.
		</p>
		<div class="field-row">
			<div class="field">
				<label for="name">Name</label>
				<input id="name" name="name" value={data.absender.name} />
			</div>
			<div class="field">
				<label for="anzeigename">Absender-Anzeigename <span class="hint">leer = Name</span></label>
				<input id="anzeigename" name="anzeigename" value={data.absender.anzeigename} />
			</div>
		</div>
		<div class="field-row">
			<div class="field">
				<label for="anschrift">Anschrift</label>
				<textarea id="anschrift" name="anschrift" rows="3">{data.absender.anschrift}</textarea>
			</div>
			<div class="field">
				<label for="telefon">Telefon</label>
				<input id="telefon" name="telefon" type="tel" value={data.absender.telefon} />
			</div>
		</div>
	</section>
	<section class="card stack">
		<h2>Signatur</h2>
		<p class="small muted" style="margin: 0">
			Wird an jede Mail angehängt (pro Vorlage abschaltbar). Platzhalter werden auch hier ersetzt.
		</p>
		<Editor name="signatur" bind:wert={signatur} label="Signatur" hoehe="7rem" />
	</section>
	<div class="form-actions"><button class="btn btn-primary">Speichern</button></div>
</form>
