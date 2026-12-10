<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import Editor from '#lib/components/Editor.svelte';
	import MailVorschau from '#lib/components/MailVorschau.svelte';
	import { dateigroesse, zeit } from '#lib/format.js';
	import { ersetzeHtml, ersetzeText, unbekanntePlatzhalter } from '#lib/platzhalter.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const pf = $derived(data.pf);

	let an = $state('');
	let betreff = $state('');
	let html = $state('');
	let signatur = $state(true);
	let anhaenge = $state<string[]>([]);
	let vorlageId = $state<number | null>(null);
	let entwurfId = $state<number | null>(null);
	let gespeichertUm = $state<string | null>(null);
	let sendet = $state(false);
	let editor: { setzeInhalt: (html: string) => void } | undefined = $state();
	let formular: HTMLFormElement | undefined = $state();

	$effect.pre(() => {
		const e = data.entwurf;
		entwurfId = e?.id ?? null;
		an = (e?.empfaenger[pf.id] ?? [data.mail.von]).join(', ');
		betreff = e?.betreff || data.betreff;
		html = e?.html || `${data.standardText}${data.zitat}`;
		anhaenge = e?.anhangIds ?? [];
		vorlageId = e?.vorlageId ?? null;
	});

	function vorlageWaehlen(id: number) {
		const v = data.vorlagen.find((x) => x.id === id);
		if (!v) return;
		// Text vor dem Zitat ersetzen, Zitat behalten
		const i = html.indexOf('<blockquote>');
		const zitatTeil = i >= 0 ? html.slice(html.lastIndexOf('<p>', i)) : data.zitat;
		vorlageId = id;
		html = `${v.html}${zitatTeil}`;
		editor?.setzeInhalt(html);
		signatur = v.signatur;
	}

	let inhalt = $derived(signatur && data.signatur ? `${html}<br>${data.signatur}` : html);
	let unbekannt = $derived(unbekanntePlatzhalter(`${betreff} ${html}`));

	let timer: ReturnType<typeof setTimeout> | undefined;
	let erster = true;
	$effect(() => {
		void [an, betreff, html, anhaenge.length, vorlageId];
		if (erster) {
			erster = false;
			return;
		}
		clearTimeout(timer);
		timer = setTimeout(() => void entwurfSpeichern(), 2500);
		return () => clearTimeout(timer);
	});

	async function entwurfSpeichern() {
		if (!formular || sendet) return;
		const res = await fetch('?/entwurf', {
			method: 'POST',
			body: new FormData(formular),
			headers: { 'x-sveltekit-action': 'true' }
		});
		const r = deserialize(await res.text());
		if (r.type === 'success' && r.data) {
			entwurfId = r.data.entwurfId as number;
			gespeichertUm = r.data.gespeichertUm as string;
		}
	}
</script>

<svelte:head><title>Antworten – {data.mail.betreff}</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/mails/{data.mail.id}" class="small">← {data.mail.betreff || 'Mail'}</a>
		<h1>Antworten an {pf.firmaName}</h1>
		<p class="sub">{pf.projektTitel}</p>
	</div>
	<div class="small muted">
		{#if gespeichertUm}Entwurf gespeichert um {zeit(gespeichertUm)}{/if}
	</div>
</div>

{#if !data.postfachBereit}
	<div class="alert alert-warning" style="margin-bottom: 1rem">
		Das Postfach ist noch nicht eingerichtet. <a href="/einstellungen/postfach">Jetzt einrichten</a>
	</div>
{/if}
{#if form && 'fehler' in form && form.fehler}
	<div class="alert alert-danger" role="alert" style="margin-bottom: 1rem">{form.fehler}</div>
{/if}
{#if pf.rueckfrageOffen}
	<div class="alert alert-warning" style="margin-bottom: 1rem">
		Rückfrage offen – die Markierung wird mit dem Senden dieser Antwort entfernt.
	</div>
{/if}

<form
	method="POST"
	action="?/senden"
	bind:this={formular}
	class="antwort"
	use:enhance={({ action }) => {
		if (action.search === '?/senden') sendet = true;
		return async ({ update }) => {
			await update({ reset: false });
			sendet = false;
		};
	}}
>
	<input type="hidden" name="entwurfId" value={entwurfId ?? ''} />
	<input type="hidden" name="vorlageId" value={vorlageId ?? ''} />

	<section class="card stack">
		<div class="field">
			<label for="an">An <span class="hint">mehrere mit Komma trennen</span></label>
			<input id="an" name="an" bind:value={an} required autocomplete="off" />
		</div>
		<div class="row-between">
			<div class="field" style="flex: 1">
				<label for="betreff">Betreff</label>
				<input id="betreff" name="betreff" bind:value={betreff} required />
			</div>
		</div>
		<div class="row">
			<label for="vorlage" class="small">Vorlage</label>
			<select
				id="vorlage"
				value={vorlageId ?? ''}
				onchange={(e) => vorlageWaehlen(Number(e.currentTarget.value))}
				style="width: auto"
			>
				<option value="">– ohne –</option>
				{#each data.vorlagen as v (v.id)}<option value={v.id}>{v.name}</option>{/each}
			</select>
		</div>
		<Editor
			bind:this={editor}
			name="html"
			bind:wert={html}
			label="Antwort"
			textbausteine={data.textbausteine}
			hoehe="18rem"
		/>
		<label class="check">
			<input type="checkbox" name="signatur" bind:checked={signatur} /> Signatur anhängen
		</label>
	</section>

	<section class="card stack-sm">
		<h2>Anhänge</h2>
		{#each data.anhaenge as a (a.id)}
			<label class="check">
				<input type="checkbox" name="anhang[]" value={a.id} bind:group={anhaenge} />
				{a.name} <span class="faint small">({dateigroesse(a.groesse)})</span>
			</label>
		{:else}
			<p class="small muted" style="margin: 0">Keine Projekt-Anhänge vorhanden.</p>
		{/each}
		<div class="row">
			<input
				type="file"
				name="dateien"
				multiple
				form="upload"
				aria-label="Anhänge hochladen"
				style="flex: 1; min-width: 0"
			/>
			<button class="btn btn-sm" form="upload">Hochladen</button>
		</div>
	</section>

	<section class="card stack-sm">
		<h2>Vorschau</h2>
		{#if unbekannt.length}
			<div class="alert alert-warning">
				Unbekannte Platzhalter bleiben stehen: {unbekannt.map((u) => `{{${u}}}`).join(', ')}
			</div>
		{/if}
		<MailVorschau
			betreff={ersetzeText(betreff, data.werte)}
			html={ersetzeHtml(inhalt, data.werte)}
		/>
	</section>

	<div class="aktionen card">
		<button class="btn btn-primary" disabled={sendet || !data.postfachBereit}>
			{sendet ? 'Wird gesendet …' : 'Antwort senden'}
		</button>
		<button class="btn" type="button" onclick={entwurfSpeichern}>Als Entwurf speichern</button>
		{#if entwurfId}
			<button
				class="btn btn-ghost"
				formaction="?/entwurfVerwerfen"
				formnovalidate
				onclick={(e) => {
					if (!confirm('Entwurf verwerfen?')) e.preventDefault();
				}}
			>
				Entwurf verwerfen
			</button>
		{/if}
	</div>
</form>

<form
	id="upload"
	method="POST"
	action="?/anhangHochladen"
	enctype="multipart/form-data"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: true, invalidateAll: true })}
></form>

<style>
	.antwort {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 1000px;
	}
	.aktionen {
		display: flex;
		gap: 0.6rem;
		align-items: center;
		flex-wrap: wrap;
		position: sticky;
		bottom: 0.5rem;
		box-shadow: var(--shadow-lg);
	}
</style>
