<script lang="ts">
	import { enhance } from '$app/forms';
	import Notizen from '#lib/components/Notizen.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import Timeline from '#lib/components/Timeline.svelte';
	import { datum, datumZeit, heute, sterne } from '#lib/format.js';
	import { kontaktName } from '#lib/kontakt.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const pf = $derived(data.pf);
	const h = heute();
</script>

<svelte:head><title>{pf.firmaName} – {data.projekt.titel}</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/projekte/{data.projekt.id}" class="small">← {data.projekt.titel}</a>
		<h1>
			{pf.firmaName}
			{#if pf.gewerkName}<span class="muted" style="font-weight: 400">· {pf.gewerkName}</span>{/if}
		</h1>
		<div class="row" style="margin-top: 0.3rem">
			<StatusBadge name={pf.statusName} farbe={pf.statusFarbe} />
			{#if data.firma.bewertung}<span class="stars">{sterne(data.firma.bewertung)}</span>{/if}
			<a class="small" href="/firmen/{pf.firmaId}">Firmendaten</a>
		</div>
	</div>
</div>

{#if pf.unzustellbar}
	<div class="alert alert-danger" style="margin-bottom: 1rem">
		<strong>Unzustellbar:</strong>
		{pf.unzustellbar.grund}
		{#if pf.unzustellbar.adresse}(Adresse: {pf.unzustellbar.adresse}){/if} · {datumZeit(
			pf.unzustellbar.am
		)}
	</div>
{/if}
{#if pf.rueckfrageOffen}
	<div class="alert alert-warning row-between" style="margin-bottom: 1rem">
		<span><strong>Rückfrage offen:</strong> Die Firma wartet auf eine Antwort.</span>
		<form method="POST" action="?/rueckfrage" use:enhance>
			<input type="hidden" name="offen" value="0" />
			<button class="btn btn-sm">Als erledigt markieren</button>
		</form>
	</div>
{/if}

<div class="grid-2">
	<div class="stack">
		<section class="card stack-sm">
			<h2>Stand</h2>
			<form method="POST" action="?/status" use:enhance class="field">
				<label for="statusId">Status</label>
				<select
					id="statusId"
					name="statusId"
					value={pf.statusId}
					onchange={(e) => e.currentTarget.form?.requestSubmit()}
				>
					{#each data.status as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
				</select>
			</form>
			<form method="POST" action="?/gewerk" use:enhance class="field">
				<label for="gewerkId">Angefragt für Gewerk</label>
				<select
					id="gewerkId"
					name="gewerkId"
					value={pf.gewerkId ?? 0}
					onchange={(e) => e.currentTarget.form?.requestSubmit()}
				>
					<option value={0}>ohne Gewerk</option>
					{#each data.gewerke as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
				</select>
			</form>
			<form method="POST" action="?/erinnerung" use:enhance class="field">
				<label for="erinnerungAm">Erinnerung am</label>
				<div class="row">
					<input
						id="erinnerungAm"
						name="erinnerungAm"
						type="date"
						value={pf.erinnerungAm ?? ''}
						style="max-width: 200px"
					/>
					<button class="btn btn-sm">Speichern</button>
					{#if pf.erinnerungAm && pf.erinnerungAm <= h}<span class="badge badge-warning">
							fällig
						</span>{/if}
				</div>
			</form>
			<dl class="daten small">
				<dt>Angefragt</dt>
				<dd>{datum(pf.angefragtAm)}</dd>
				<dt>Letzte Antwort</dt>
				<dd>{datum(pf.letzteAntwortAm)}</dd>
			</dl>
			{#if !pf.rueckfrageOffen}
				<form method="POST" action="?/rueckfrage" use:enhance>
					<input type="hidden" name="offen" value="1" />
					<button class="link-btn small">Als „Rückfrage offen“ markieren</button>
				</form>
			{/if}
		</section>

		<section class="card">
			<h2>Ansprechpartner</h2>
			{#if data.kontakte.length === 0}
				<p class="muted">
					Keine Kontakte hinterlegt. <a href="/firmen/{pf.firmaId}">Kontakt anlegen</a>
				</p>
			{:else}
				<ul class="list">
					{#each data.kontakte as k (k.id)}
						<li>
							<strong>{kontaktName(k, true) || k.email}</strong>
							{#if k.hauptkontakt}<span class="badge badge-primary">Hauptkontakt</span>{/if}
							<div class="small">
								{#if k.email}<a href="mailto:{k.email}">{k.email}</a>{/if}
								{#if k.telefon}· <a href="tel:{k.telefon}">{k.telefon}</a>{/if}
							</div>
						</li>
					{/each}
				</ul>
				<p class="small faint" style="margin: 0.5rem 0 0">Anrede in Mails: „{data.anrede}“</p>
			{/if}
		</section>

		<Notizen notizen={data.notizen} titel="Notizen (in diesem Projekt)" />

		{#if data.firmenNotizen.length}
			<section class="card">
				<h2>Notizen zur Firma (global)</h2>
				<ul class="list">
					{#each data.firmenNotizen as n (n.id)}
						<li class="prose">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- serverseitig bereinigt -->
							{@html n.html}
							<div class="small faint">{datumZeit(n.erstelltAm)}</div>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>

	<div class="stack">
		<section class="card">
			<h2>Verlauf</h2>
			<Timeline eintraege={data.aktivitaeten} />
		</section>
		<section class="card">
			<h2>Aus dem Projekt entfernen</h2>
			<p class="small muted">Entfernt die Firma mit Notizen und Verlauf aus diesem Projekt.</p>
			<form method="POST" action="?/entfernen">
				<button
					class="btn btn-danger"
					onclick={(e) => {
						if (!confirm(`${pf.firmaName} aus dem Projekt entfernen?`)) e.preventDefault();
					}}
				>
					Entfernen
				</button>
			</form>
		</section>
	</div>
</div>

<style>
	.daten {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.3rem 1rem;
		margin: 0.5rem 0 0;
	}
	dt {
		color: var(--text-muted);
	}
	dd {
		margin: 0;
	}
</style>
