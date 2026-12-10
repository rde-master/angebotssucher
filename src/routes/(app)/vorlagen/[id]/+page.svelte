<script lang="ts">
	import { enhance } from '$app/forms';
	import Editor from '#lib/components/Editor.svelte';
	import MailVorschau from '#lib/components/MailVorschau.svelte';
	import { dateigroesse } from '#lib/format.js';
	import {
		ersetzeHtml,
		ersetzeText,
		PLATZHALTER,
		unbekanntePlatzhalter
	} from '#lib/platzhalter.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const v = $derived(data.vorlage);

	let html = $state('');
	let betreff = $state('');
	let signatur = $state(true);
	$effect.pre(() => {
		html = data.vorlage.html;
		betreff = data.vorlage.betreff;
		signatur = data.vorlage.signatur;
	});

	let vorschauHtml = $derived(
		ersetzeHtml(signatur && data.signatur ? `${html}<br>${data.signatur}` : html, data.beispiel)
	);
	let vorschauBetreff = $derived(ersetzeText(betreff, data.beispiel));
	let unbekanntImBetreff = $derived(unbekanntePlatzhalter(betreff));
	let zuGross = $derived(data.anhangGroesse > data.maxAnhangMB * 1024 * 1024);
	let betreffFeld: HTMLInputElement | undefined = $state();
</script>

<svelte:head><title>{v.name} – Vorlagen</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/vorlagen" class="small">← Vorlagen</a>
		<h1>{v.name}</h1>
	</div>
</div>

{#if form && 'gespeichert' in form}<div class="alert alert-success" style="margin-bottom: 1rem">
		Gespeichert.
	</div>{/if}
{#if form && 'testOk' in form}<div class="alert alert-success" style="margin-bottom: 1rem">
		{form.testOk}
	</div>{/if}
{#if form && 'testFehler' in form}<div class="alert alert-danger" style="margin-bottom: 1rem">
		Testversand fehlgeschlagen: {form.testFehler}
	</div>{/if}

<div class="grid-2">
	<form
		method="POST"
		action="?/speichern"
		class="card stack"
		use:enhance={() =>
			async ({ update }) =>
				update({ reset: false })}
	>
		<div class="field-row">
			<div class="field">
				<label for="name">Name</label>
				<input id="name" name="name" required value={v.name} />
			</div>
			<div class="field">
				<label for="typ">Typ</label>
				<select id="typ" name="typ" value={v.typ}>
					{#each Object.entries(data.typen) as [wert, label] (wert)}<option value={wert}>
							{label}
						</option>{/each}
				</select>
			</div>
		</div>
		<div class="field">
			<label for="betreff">Betreff</label>
			<div class="row" style="flex-wrap: nowrap">
				<input id="betreff" name="betreff" bind:value={betreff} bind:this={betreffFeld} />
				<select
					aria-label="Platzhalter in Betreff einfügen"
					style="width: auto"
					onchange={(e) => {
						if (e.currentTarget.value) {
							const pos = betreffFeld?.selectionStart ?? betreff.length;
							betreff = `${betreff.slice(0, pos)}{{${e.currentTarget.value}}}${betreff.slice(pos)}`;
						}
						e.currentTarget.value = '';
					}}
				>
					<option value="">{'{{…}}'}</option>
					{#each PLATZHALTER as p (p.name)}<option value={p.name}>{p.name}</option>{/each}
				</select>
			</div>
			{#if unbekanntImBetreff.length}
				<span class="small" style="color: var(--warning)">
					Unbekannte Platzhalter: {unbekanntImBetreff.join(', ')}
				</span>
			{/if}
		</div>
		<div class="field">
			<span style="font-weight: 500">Text</span>
			<Editor
				name="html"
				bind:wert={html}
				label="Text der Vorlage"
				textbausteine={data.textbausteine}
			/>
		</div>
		<label class="check">
			<input type="checkbox" name="signatur" bind:checked={signatur} /> Signatur anhängen
			<a class="small" href="/einstellungen/absender">(bearbeiten)</a>
		</label>
		<div class="form-actions">
			<button class="btn btn-primary">Speichern</button>
			<button class="btn" formaction="?/testversand">Testversand an mich</button>
			<a class="btn" href="/vorlagen">Zurück</a>
		</div>
		<p class="small muted" style="margin: 0">
			Der Testversand schickt die Mail mit Beispieldaten und allen Anhängen an deine Absenderadresse
			– Betreff mit „[TEST]“.
		</p>
	</form>

	<div class="stack">
		<section class="card">
			<h2>Vorschau mit Beispieldaten</h2>
			<MailVorschau betreff={vorschauBetreff} html={vorschauHtml} />
		</section>

		<section class="card">
			<h2>Standard-Anhänge</h2>
			{#if form && 'anhangFehler' in form}<div class="alert alert-danger">
					{form.anhangFehler}
				</div>{/if}
			<ul class="list">
				{#each data.anhaenge as a (a.id)}
					<li class="row-between">
						<a href="/dateien/{a.id}" target="_blank">{a.name}</a>
						<div class="row">
							<span class="small muted">{dateigroesse(a.groesse)}</span>
							<form method="POST" action="?/anhangEntfernen" use:enhance>
								<input type="hidden" name="dateiId" value={a.id} />
								<button class="btn btn-ghost btn-sm" aria-label="{a.name} entfernen">✕</button>
							</form>
						</div>
					</li>
				{:else}
					<li class="muted small">Keine Standard-Anhänge.</li>
				{/each}
			</ul>
			{#if zuGross}
				<div class="alert alert-warning" style="margin-top: 0.5rem">
					Die Anhänge sind zusammen {dateigroesse(data.anhangGroesse)} groß (Grenze {data.maxAnhangMB}
					MB).
				</div>
			{/if}
			<form
				method="POST"
				action="?/anhangHochladen"
				enctype="multipart/form-data"
				class="row"
				style="margin-top: 0.5rem"
				use:enhance
			>
				<input
					type="file"
					name="dateien"
					multiple
					aria-label="Anhänge auswählen"
					style="flex: 1; min-width: 0"
				/>
				<button class="btn btn-sm">Hochladen</button>
			</form>
		</section>

		<section class="card">
			<h2>Vorlage löschen</h2>
			<form method="POST" action="?/loeschen">
				<button
					class="btn btn-danger"
					onclick={(e) => {
						if (!confirm(`Vorlage „${v.name}“ löschen?`)) e.preventDefault();
					}}
				>
					Löschen
				</button>
			</form>
		</section>
	</div>
</div>
