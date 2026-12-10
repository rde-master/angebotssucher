<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import Editor from '#lib/components/Editor.svelte';
	import MailVorschau from '#lib/components/MailVorschau.svelte';
	import { dateigroesse, zeit } from '#lib/format.js';
	import { ersetzeHtml, ersetzeText, unbekanntePlatzhalter } from '#lib/platzhalter.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const p = $derived(data.projekt);

	let auswahl = $state<number[]>([]);
	let empfaenger = $state<Record<number, string[]>>({});
	let vorlageId = $state<number | null>(null);
	let betreff = $state('');
	let html = $state('');
	let signatur = $state(true);
	let art = $state('anfrage');
	let anhaenge = $state<string[]>([]);
	let entwurfId = $state<number | null>(null);
	let gespeichertUm = $state<string | null>(null);
	let vorschauFirma = $state<number | null>(null);
	let editor: { setzeInhalt: (html: string) => void } | undefined = $state();
	let formular: HTMLFormElement | undefined = $state();
	let sendet = $state(false);

	// Startwerte aus Entwurf bzw. Vorlage
	$effect.pre(() => {
		auswahl = [...data.vorauswahl];
		const e = data.entwurf;
		empfaenger = Object.fromEntries(
			data.firmen.map((f) => [
				f.id,
				e?.empfaenger[f.id] ??
					f.kontakte
						.filter((k) => k.hauptkontakt)
						.map((k) => k.email)
						.slice(0, 1)
						.concat(
							f.kontakte.some((k) => k.hauptkontakt)
								? []
								: f.kontakte.slice(0, 1).map((k) => k.email)
						)
			])
		);
		entwurfId = e?.id ?? null;
		vorlageId = data.vorlageId;
		const v = data.vorlagen.find((x) => x.id === data.vorlageId);
		betreff = e?.betreff ?? v?.betreff ?? '';
		html = e?.html ?? v?.html ?? '';
		signatur = v?.signatur ?? true;
		art = v?.typ ?? 'anfrage';
		anhaenge = e?.anhangIds ?? v?.anhangIds ?? [];
	});

	function vorlageWaehlen(id: number) {
		const v = data.vorlagen.find((x) => x.id === id);
		if (!v) return;
		if (html && html !== v.html && !confirm('Den bisherigen Text durch die Vorlage ersetzen?')) {
			return;
		}
		vorlageId = id;
		betreff = v.betreff;
		html = v.html;
		editor?.setzeInhalt(v.html);
		signatur = v.signatur;
		art = v.typ;
		anhaenge = [
			...new Set([
				...anhaenge.filter((a) => !data.vorlagen.some((x) => x.anhangIds.includes(a))),
				...v.anhangIds
			])
		];
	}

	let gewaehlteFirmen = $derived(data.firmen.filter((f) => auswahl.includes(f.id)));
	let vorschauPf = $derived(
		gewaehlteFirmen.find((f) => f.id === vorschauFirma) ?? gewaehlteFirmen[0]
	);
	let inhalt = $derived(signatur && data.signatur ? `${html}<br>${data.signatur}` : html);
	let werte = $derived(vorschauPf?.werte ?? data.beispiel);
	let groesse = $derived(
		data.anhaenge.filter((a) => anhaenge.includes(a.id)).reduce((s, a) => s + a.groesse, 0)
	);
	let unbekannt = $derived(unbekanntePlatzhalter(`${betreff} ${html}`));
	let ohneEmpfaenger = $derived(
		gewaehlteFirmen.filter((f) => (empfaenger[f.id] ?? []).length === 0)
	);

	// Entwurf automatisch speichern
	let timer: ReturnType<typeof setTimeout> | undefined;
	let erster = true;
	$effect(() => {
		void [betreff, html, auswahl.length, anhaenge.length, vorlageId, JSON.stringify(empfaenger)];
		if (erster) {
			erster = false;
			return;
		}
		clearTimeout(timer);
		timer = setTimeout(() => void entwurfSpeichern(), 2500);
		return () => clearTimeout(timer);
	});

	async function entwurfSpeichern() {
		if (!formular || sendet || (!html.trim() && !betreff.trim())) return;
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

<svelte:head><title>Mail senden – {p.titel}</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/projekte/{p.id}" class="small">← {p.titel}</a>
		<h1>Mail an Firmen senden</h1>
		<p class="sub">
			Jede Firma bekommt eine eigene Mail – keine Sammelmail, kein CC zwischen Firmen.
		</p>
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
{#if form && 'fehler' in form && form.fehler}<div
		class="alert alert-danger"
		style="margin-bottom: 1rem"
	>
		{form.fehler}
	</div>{/if}
{#if form && 'meldung' in form && form.meldung}<div
		class="alert alert-success"
		style="margin-bottom: 1rem"
	>
		{form.meldung}
	</div>{/if}

<form
	method="POST"
	action="?/senden"
	bind:this={formular}
	class="versand"
	use:enhance={({ action, cancel }) => {
		if (action.search === '?/senden') {
			if (!confirm(`${auswahl.length} Mail(s) jetzt senden?`)) {
				cancel();
				return;
			}
			sendet = true;
		}
		return async ({ update }) => {
			await update({ reset: false });
			sendet = false;
		};
	}}
>
	<input type="hidden" name="entwurfId" value={entwurfId ?? ''} />
	<input type="hidden" name="vorlageId" value={vorlageId ?? ''} />

	<section class="card stack">
		<h2>1. Firmen und Empfänger</h2>
		<div class="table-wrap">
			<table>
				<thead><tr><th></th><th>Firma</th><th>Status</th><th>Empfänger</th></tr></thead>
				<tbody>
					{#each data.firmen as f (f.id)}
						<tr>
							<td>
								<input
									type="checkbox"
									name="pf[]"
									value={f.id}
									bind:group={auswahl}
									aria-label="{f.firmaName} auswählen"
									disabled={f.kontakte.length === 0}
								/>
							</td>
							<td>
								<strong>{f.firmaName}</strong>
								{#if f.gewerkName}<span class="small muted">· {f.gewerkName}</span>{/if}
								{#if f.unzustellbar}<div>
										<span class="badge badge-danger">Unzustellbar: {f.unzustellbar.adresse}</span>
									</div>{/if}
							</td>
							<td class="small">{f.statusName}</td>
							<td>
								{#if f.kontakte.length === 0}
									<span class="small" style="color: var(--warning)">
										Keine E-Mail – <a href="/firmen/{f.firmaId}">Kontakt anlegen</a>
									</span>
								{:else}
									{#each f.kontakte as k (k.id)}
										<label class="check small">
											<input
												type="checkbox"
												name="an_{f.id}[]"
												value={k.email}
												bind:group={empfaenger[f.id]}
												disabled={!auswahl.includes(f.id)}
											/>
											{k.email}{#if k.name}<span class="faint">
													({k.name})
												</span>{/if}{#if k.hauptkontakt}<span class="badge">Haupt</span>{/if}
										</label><br />
									{/each}
								{/if}
							</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="empty">Noch keine Firmen im Projekt.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if ohneEmpfaenger.length}
			<p class="small" style="color: var(--danger); margin: 0">
				Ohne Empfänger: {ohneEmpfaenger.map((f) => f.firmaName).join(', ')}
			</p>
		{/if}
	</section>

	<section class="card stack">
		<div class="row-between">
			<h2>2. Text</h2>
			<div class="row">
				<label for="vorlage" class="small">Vorlage</label>
				<select
					id="vorlage"
					value={vorlageId ?? ''}
					onchange={(e) => vorlageWaehlen(Number(e.currentTarget.value))}
					style="width: auto"
				>
					<option value="" disabled>– wählen –</option>
					{#each data.vorlagen as v (v.id)}<option value={v.id}>{v.name}</option>{/each}
				</select>
				<label for="art" class="small">Art</label>
				<select id="art" name="art" bind:value={art} style="width: auto">
					<option value="anfrage">Anfrage</option>
					<option value="nachfassen">Nachfassen</option>
					<option value="absage">Absage</option>
					<option value="auftrag">Auftrag</option>
					<option value="sonstiges">Sonstiges</option>
				</select>
			</div>
		</div>
		<div class="field">
			<label for="betreff">Betreff</label>
			<input id="betreff" name="betreff" bind:value={betreff} required />
		</div>
		<Editor
			bind:this={editor}
			name="html"
			bind:wert={html}
			label="Mailtext"
			textbausteine={data.textbausteine}
		/>
		<label class="check">
			<input type="checkbox" name="signatur" bind:checked={signatur} /> Signatur anhängen
		</label>
	</section>

	<section class="card stack">
		<h2>3. Anhänge</h2>
		{#if data.anhaenge.length === 0}
			<p class="muted small" style="margin: 0">
				Keine Anhänge verfügbar. Lade unten Dateien hoch (sie werden Projekt-Anhänge).
			</p>
		{/if}
		<div class="anhaenge">
			{#each data.anhaenge as a (a.id)}
				<label class="check">
					<input type="checkbox" name="anhang[]" value={a.id} bind:group={anhaenge} />
					{a.name}
					<span class="faint small">
						({dateigroesse(a.groesse)}, {a.quelle === 'vorlage'
							? 'Vorlage'
							: a.quelle === 'projekt'
								? 'Projekt'
								: 'Entwurf'})
					</span>
				</label>
			{/each}
		</div>
		<div class="small" class:warn={groesse > data.maxAnhangMB * 1024 * 1024}>
			Gesamt: {dateigroesse(groesse)}
			{#if groesse > data.maxAnhangMB * 1024 * 1024}– größer als {data.maxAnhangMB} MB, manche Postfächer
				lehnen das ab.{/if}
		</div>
		<div class="row">
			<input
				type="file"
				name="dateien"
				multiple
				form="upload"
				aria-label="Weitere Anhänge hochladen"
				style="flex: 1; min-width: 0"
			/>
			<button class="btn btn-sm" form="upload">Hochladen</button>
		</div>
	</section>

	<section class="card stack">
		<div class="row-between">
			<h2>4. Vorschau je Firma</h2>
			{#if gewaehlteFirmen.length > 1}
				<select
					aria-label="Firma für die Vorschau"
					style="width: auto"
					onchange={(e) => (vorschauFirma = Number(e.currentTarget.value))}
				>
					{#each gewaehlteFirmen as f (f.id)}<option value={f.id}>{f.firmaName}</option>{/each}
				</select>
			{/if}
		</div>
		{#if unbekannt.length}
			<div class="alert alert-warning">
				Unbekannte Platzhalter bleiben stehen: {unbekannt.map((u) => `{{${u}}}`).join(', ')}
			</div>
		{/if}
		{#if vorschauPf}
			<div class="small muted">An: {(empfaenger[vorschauPf.id] ?? []).join(', ') || '–'}</div>
		{:else}
			<div class="small muted">Keine Firma ausgewählt – Vorschau mit Beispieldaten.</div>
		{/if}
		<MailVorschau betreff={ersetzeText(betreff, werte)} html={ersetzeHtml(inhalt, werte)} />
	</section>

	<div class="aktionen card">
		<button
			class="btn btn-primary"
			disabled={sendet || auswahl.length === 0 || ohneEmpfaenger.length > 0 || !data.postfachBereit}
		>
			{sendet ? 'Wird eingereiht …' : `${auswahl.length} Mail(s) senden`}
		</button>
		<button class="btn" formaction="?/testversand" disabled={!data.postfachBereit}>
			Testversand an mich
		</button>
		<button class="btn" type="button" onclick={entwurfSpeichern}>Als Entwurf speichern</button>
		<span class="small muted">
			{#if auswahl.length > 1}Zwischen den Mails wird {data.pauseSekunden} Sek. gewartet.{/if}
		</span>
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
	.versand {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 1100px;
	}
	.anhaenge {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.warn {
		color: var(--warning);
		font-weight: 600;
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
