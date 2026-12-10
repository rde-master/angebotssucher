<script lang="ts">
	import { enhance } from '$app/forms';
	import AngebotFelder from '#lib/components/AngebotFelder.svelte';
	import MailVorschau from '#lib/components/MailVorschau.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import Notizen from '#lib/components/Notizen.svelte';
	import PdfVorschau from '#lib/components/PdfVorschau.svelte';
	import ZuordnenFormular from '#lib/components/ZuordnenFormular.svelte';
	import { dateigroesse, datum, datumZeit } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const m = $derived(data.mail);
	const pf = $derived(data.pf);

	let bilderLaden = $state(false);
	let vorschau = $state<string | null>(null);
	let angebotFuer = $state<{ id: string; name: string } | null>(null);
	let angebotOffen = $state(false);

	let hatExterneBilder = $derived(/<img[^>]+src=["']?https?:/i.test(m.html ?? ''));
	let zurueck = $derived(
		pf
			? {
					href: `/projekte/${pf.projektId}/firmen/${pf.id}`,
					text: `${pf.firmaName} · ${pf.projektTitel}`
				}
			: { href: '/eingang', text: 'Eingang' }
	);
	const istPdf = (mime: string) => mime === 'application/pdf';
	const istBild = (mime: string) => /^image\/(png|jpeg|gif|webp)$/.test(mime);
	const ohneEndung = (name: string) => name.replace(/\.[^.]+$/, '');

	function angebotStarten(a: { id: string; name: string }) {
		angebotFuer = a;
		angebotOffen = true;
	}
</script>

<svelte:head><title>{m.betreff || '(ohne Betreff)'}</title></svelte:head>

<div class="page-header">
	<div>
		<a href={zurueck.href} class="small">← {zurueck.text}</a>
		<h1>{m.betreff || '(ohne Betreff)'}</h1>
		<div class="row small" style="margin-top: 0.3rem">
			{#if m.richtung === 'aus'}
				<span class="badge">Gesendet</span>
				{#if m.versandStatus && m.versandStatus !== 'gesendet'}<span class="badge badge-warning">
						{m.versandStatus === 'fehler' ? 'Versand fehlgeschlagen' : 'In Warteschlange'}
					</span>{/if}
			{:else}
				<span class="badge badge-primary">Empfangen</span>
			{/if}
			{#if m.automatisch}<span class="badge badge-warning">
					Automatische Antwort{#if m.rueckkehrAm}&nbsp;· zurück ab {datum(m.rueckkehrAm)}{/if}
				</span>{/if}
			{#if m.unzustellbar}<span class="badge badge-danger">Unzustellbar</span>{/if}
			{#if m.zuordnung === 'offen'}<span class="badge badge-warning">Nicht zugeordnet</span>{/if}
			{#if m.zuordnung === 'ignoriert'}<span class="badge">Ignoriert</span>{/if}
		</div>
	</div>
	<div class="row">
		{#if m.richtung === 'ein' && pf}
			<a class="btn btn-primary" href="/mails/{m.id}/antworten">Antworten</a>
		{/if}
		{#if m.richtung === 'ein'}
			<form method="POST" action="?/ungelesen">
				<button class="btn">Als ungelesen markieren</button>
			</form>
		{/if}
	</div>
</div>

{#if form && 'fehler' in form && typeof form.fehler === 'string'}
	<div class="alert alert-danger" role="alert">{form.fehler}</div>
{/if}
{#if form && 'angebotOk' in form}
	<div class="alert alert-success" role="status">Angebot gespeichert.</div>
{/if}

{#if m.richtung === 'ein' && (m.zuordnung === 'offen' || m.zuordnung === 'ignoriert' || !pf)}
	<section class="card stack-sm" style="margin-bottom: 1rem">
		<h2>Zuordnen</h2>
		<p class="small muted" style="margin: 0">
			Die Mail ist eine Antwort auf eine Mail aus der App, der Absender ist aber keiner Firma
			zugeordnet. Wähle die Firma im Projekt aus.
		</p>
		<ZuordnenFormular
			ziele={data.ziele}
			vorschlag={data.vorschlag}
			firmaId={m.firmaId}
			absender={m.von}
		/>
		{#if m.zuordnung === 'offen'}
			<form method="POST" action="?/ignorieren">
				<button class="link-btn small">Mail ignorieren</button>
			</form>
		{/if}
	</section>
{/if}

<div class="mail-layout">
	<div class="stack">
		<section class="card stack-sm">
			<dl class="kopf small">
				<dt>Von</dt>
				<dd>
					{#if m.vonName}{m.vonName} &lt;{m.von}&gt;{:else}{m.von}{/if}
				</dd>
				<dt>An</dt>
				<dd>{m.an.join(', ') || '–'}</dd>
				{#if m.cc.length}
					<dt>Cc</dt>
					<dd>{m.cc.join(', ')}</dd>
				{/if}
				<dt>Datum</dt>
				<dd>{datumZeit(m.datum)}</dd>
				{#if pf}
					<dt>Firma</dt>
					<dd>
						<a href="/projekte/{pf.projektId}/firmen/{pf.id}">{pf.firmaName}</a> · {pf.projektTitel}
					</dd>
				{/if}
			</dl>
			{#if hatExterneBilder && !data.externeBilder && !bilderLaden}
				<div class="alert small row-between">
					<span>Externe Bilder wurden blockiert (Schutz vor Zählpixeln).</span>
					<button class="btn btn-sm" type="button" onclick={() => (bilderLaden = true)}>
						Bilder laden
					</button>
				</div>
			{/if}
			<MailVorschau
				html={m.html ?? ''}
				hoehe={520}
				externeBilder={data.externeBilder || bilderLaden}
				titel="Inhalt der Mail"
			/>
		</section>

		{#if m.anhaenge.length}
			<section class="card">
				<h2>Anhänge ({m.anhaenge.length})</h2>
				<ul class="list">
					{#each m.anhaenge as a (a.id)}
						<li class="stack-sm">
							<div class="row-between">
								<div>
									<a href="/dateien/{a.id}" target="_blank" rel="noopener">
										<strong>{a.name}</strong>
									</a>
									<span class="small muted">· {dateigroesse(a.groesse)}</span>
									{#if data.angeboteDateiIds.includes(a.id)}<span class="badge badge-primary">
											Angebot
										</span>{/if}
								</div>
								<div class="row">
									{#if istPdf(a.mime) || istBild(a.mime)}
										<button
											type="button"
											class="btn btn-sm"
											aria-expanded={vorschau === a.id}
											onclick={() => (vorschau = vorschau === a.id ? null : a.id)}
										>
											{vorschau === a.id ? 'Vorschau schließen' : 'Vorschau'}
										</button>
									{/if}
									<a class="btn btn-sm" href="/dateien/{a.id}?download=1">Herunterladen</a>
									{#if pf && m.richtung === 'ein'}
										<button type="button" class="btn btn-sm" onclick={() => angebotStarten(a)}>
											Als Angebot markieren
										</button>
									{/if}
								</div>
							</div>
							{#if vorschau === a.id}
								{#if istPdf(a.mime)}
									<PdfVorschau url="/dateien/{a.id}" titel={a.name} />
								{:else}
									<img src="/dateien/{a.id}" alt={a.name} class="bild" />
								{/if}
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>

	<div class="stack">
		{#if pf && m.richtung === 'ein'}
			<section class="card stack-sm">
				<h2>Rückfrage</h2>
				{#if pf.rueckfrageOffen && pf.rueckfrageMailId === m.id}
					<p class="small" style="margin: 0">
						Diese Mail ist als <strong>„Rückfrage offen“</strong> markiert. Die Markierung verschwindet,
						sobald du aus der App antwortest.
					</p>
					<form method="POST" action="?/rueckfrage" use:enhance>
						<input type="hidden" name="offen" value="0" />
						<button class="btn btn-sm">Rückfrage erledigt</button>
					</form>
				{:else}
					<p class="small muted" style="margin: 0">Will die Firma etwas wissen? Dann markieren.</p>
					<form method="POST" action="?/rueckfrage" use:enhance>
						<input type="hidden" name="offen" value="1" />
						<button class="btn btn-sm">Als „Rückfrage offen“ markieren</button>
					</form>
				{/if}
			</section>
		{/if}
		{#if m.richtung === 'ein' && pf && m.zuordnung !== 'offen'}
			<details class="card">
				<summary>Andere Firma zuordnen</summary>
				<div style="margin-top: 0.75rem">
					<ZuordnenFormular ziele={data.ziele} vorschlag={pf.id} absender={m.von} id="umordnen" />
				</div>
			</details>
		{/if}
		<Notizen notizen={data.notizen} titel="Notizen zur Mail" />
	</div>
</div>

<Modal bind:offen={angebotOffen} titel="Als Angebot markieren">
	{#if angebotFuer}
		<form
			method="POST"
			action="?/angebot"
			class="stack"
			use:enhance={() =>
				async ({ result, update }) => {
					await update();
					if (result.type === 'success') angebotOffen = false;
				}}
		>
			<input type="hidden" name="dateiId" value={angebotFuer.id} />
			<p class="small muted" style="margin: 0">
				Datei: <strong>{angebotFuer.name}</strong>. Das neue Angebot wird als „aktuell“ markiert und
				zählt im Preisvergleich.
			</p>
			<AngebotFelder
				werte={{ bezeichnung: ohneEndung(angebotFuer.name), datum: m.datum.slice(0, 10) }}
				kriterien={data.kriterien}
				fehler={form && 'fehler' in form && typeof form.fehler === 'object' ? form.fehler : {}}
			/>
			<div class="row">
				<button class="btn btn-primary">Angebot speichern</button>
				<button type="button" class="btn" onclick={() => (angebotOffen = false)}>Abbrechen</button>
			</div>
		</form>
	{/if}
</Modal>

<style>
	.mail-layout {
		display: grid;
		gap: 1rem;
		grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
		align-items: start;
	}
	@media (max-width: 900px) {
		.mail-layout {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.kopf {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.25rem 1rem;
		margin: 0;
	}
	dt {
		color: var(--text-muted);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	.bild {
		max-width: 100%;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
	}
	summary {
		cursor: pointer;
		font-weight: 500;
	}
</style>
