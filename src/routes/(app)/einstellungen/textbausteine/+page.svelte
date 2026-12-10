<script lang="ts">
	import { enhance } from '$app/forms';
	import Editor from '#lib/components/Editor.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type T = (typeof data.textbausteine)[number];
	let offen = $state(false);
	let aktuell = $state<Partial<T>>({});
	let html = $state('');

	function bearbeiten(t: Partial<T>) {
		aktuell = t;
		html = t.html ?? '';
		offen = true;
	}
</script>

<svelte:head><title>Textbausteine – Einstellungen</title></svelte:head>

<section class="card">
	<div class="row-between">
		<h2>Textbausteine</h2>
		<button class="btn btn-primary btn-sm" onclick={() => bearbeiten({})}>+ Textbaustein</button>
	</div>
	<p class="small muted">
		Kurze Textstücke (mit Platzhaltern), die du beim Schreiben über die Auswahl im Editor oder per
		Kürzel einfügst: <code>;kürzel</code> gefolgt von einem Leerzeichen.
	</p>
	{#if form?.fehler}<div class="alert alert-danger">{form.fehler}</div>{/if}
	<ul class="list">
		{#each data.textbausteine as t (t.id)}
			<li class="row-between">
				<div>
					<strong>{t.name}</strong>
					{#if t.kuerzel}<code class="small">;{t.kuerzel}</code>{/if}
				</div>
				<div class="row">
					<button class="btn btn-sm" onclick={() => bearbeiten(t)}>Bearbeiten</button>
					<form method="POST" action="?/loeschen" use:enhance>
						<input type="hidden" name="id" value={t.id} />
						<button
							class="btn btn-sm btn-danger"
							onclick={(e) => {
								if (!confirm('Textbaustein löschen?')) e.preventDefault();
							}}
						>
							Löschen
						</button>
					</form>
				</div>
			</li>
		{:else}
			<li class="muted">
				Noch keine Textbausteine. Beispiel: „Besichtigung“ mit dem Kürzel <code>;bes</code>.
			</li>
		{/each}
	</ul>
</section>

<Modal bind:offen titel={aktuell.id ? 'Textbaustein bearbeiten' : 'Neuer Textbaustein'} breit>
	<form
		method="POST"
		action="?/speichern"
		class="stack"
		use:enhance={() =>
			async ({ result, update }) => {
				await update();
				if (result.type === 'success') offen = false;
			}}
	>
		{#if aktuell.id}<input type="hidden" name="id" value={aktuell.id} />{/if}
		<div class="field-row">
			<div class="field">
				<label for="tb-name">Name</label>
				<input id="tb-name" name="name" required value={aktuell.name ?? ''} />
			</div>
			<div class="field">
				<label for="tb-kuerzel">Kürzel <span class="hint">optional, ohne Semikolon</span></label>
				<input id="tb-kuerzel" name="kuerzel" value={aktuell.kuerzel ?? ''} />
			</div>
		</div>
		<Editor name="html" bind:wert={html} label="Inhalt des Textbausteins" hoehe="8rem" />
		<div class="form-actions">
			<button class="btn btn-primary">Speichern</button>
			<button type="button" class="btn" onclick={() => (offen = false)}>Abbrechen</button>
		</div>
	</form>
</Modal>
