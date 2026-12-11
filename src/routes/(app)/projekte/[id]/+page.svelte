<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Anhaenge from '#lib/components/Anhaenge.svelte';
	import Aufgaben from '#lib/components/Aufgaben.svelte';
	import FirmenHinzufuegen from '#lib/components/FirmenHinzufuegen.svelte';
	import Notizen from '#lib/components/Notizen.svelte';
	import Preisvergleich from '#lib/components/Preisvergleich.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import Timeline from '#lib/components/Timeline.svelte';
	import VersandFortschritt from '#lib/components/VersandFortschritt.svelte';
	import { datum, datumZeit, euro, heute } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const p = $derived(data.projekt);
	let hinzufuegenOffen = $state(false);
	let vorauswahl = $state<number | null>(null);
	let ansicht = $state<'tabelle' | 'kacheln'>('tabelle');

	$effect(() => {
		const id = Number(page.url.searchParams.get('hinzufuegen'));
		if (id) {
			vorauswahl = id;
			hinzufuegenOffen = true;
		}
	});

	let gruppen = $derived(
		data.status
			.map((s) => ({ status: s, firmen: data.firmen.filter((f) => f.statusId === s.id) }))
			.filter((g) => g.firmen.length > 0 || !g.status.abgeschlossen)
	);
	const h = heute();
	const hw = $derived(data.hinweise);
	function tageBis(iso: string): number {
		return Math.round((new Date(iso).getTime() - new Date(h).getTime()) / 86_400_000);
	}
</script>

<svelte:head><title>{p.titel} – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/projekte" class="small">← Projekte</a>
		<h1>{p.titel}</h1>
		<div class="row small muted" style="margin-top: 0.3rem">
			{#if p.status !== 'aktiv'}<span class="badge badge-warning">{p.status}</span>{/if}
			{#if p.adresse}<span>{p.adresse}</span>{/if}
			{#if p.antwortfrist}
				<span class:frist-ueber={p.antwortfrist < h}>Antwortfrist: {datum(p.antwortfrist)}</span>
			{/if}
			{#if p.budgetCent !== null}<span>Budget: {euro(p.budgetCent, true)}</span>{/if}
		</div>
	</div>
	<div class="row">
		<form method="POST" action="?/projektStatus" use:enhance>
			<label class="visually-hidden" for="projektstatus">Projektstatus</label>
			<select
				id="projektstatus"
				name="status"
				value={p.status}
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
			>
				<option value="aktiv">Aktiv</option>
				<option value="abgeschlossen">Abgeschlossen</option>
				<option value="archiviert">Archiviert</option>
			</select>
		</form>
		<a class="btn" href="/projekte/{p.id}/bearbeiten">Bearbeiten</a>
		<button class="btn" onclick={() => (hinzufuegenOffen = true)}>+ Firmen</button>
		<a class="btn btn-primary" href="/projekte/{p.id}/versand">Mail senden</a>
	</div>
</div>

{#if p.status !== 'aktiv'}
	<div class="alert alert-warning" style="margin-bottom: 1rem">
		Dieses Projekt ist nicht aktiv. Eingehende Mails werden ihm nicht mehr zugeordnet. Setze es
		wieder auf „Aktiv“, um Antworten zu empfangen.
	</div>
{/if}

<div class="stack">
	{#if page.url.searchParams.get('versand')}
		<VersandFortschritt projektId={p.id} gruppe={page.url.searchParams.get('versand') ?? ''} />
	{/if}
	{#if data.warteschlange.length}
		<section class="card">
			<h2>Warteschlange</h2>
			<ul class="list">
				{#each data.warteschlange as m (m.id)}
					<li class="row-between">
						<div>
							<strong>{m.an.join(', ')}</strong> – {m.betreff}
							<div class="small" class:fehlertext={m.versandStatus === 'fehler'}>
								{m.versandStatus === 'fehler'
									? `Fehlgeschlagen nach ${m.versuche} Versuchen: ${m.fehler}`
									: m.fehler
										? `Neuer Versuch geplant (${m.fehler})`
										: 'Wartet auf Versand'}
							</div>
						</div>
						<div class="row">
							<form method="POST" action="?/erneutSenden" use:enhance>
								<input type="hidden" name="mailId" value={m.id} />
								<button class="btn btn-sm">Erneut senden</button>
							</form>
							<form method="POST" action="?/versandAbbrechen" use:enhance>
								<input type="hidden" name="mailId" value={m.id} />
								<button class="btn btn-sm btn-danger">Verwerfen</button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if data.entwuerfe.length}
		<section class="card">
			<h2>Entwürfe</h2>
			<ul class="list">
				{#each data.entwuerfe as e (e.id)}
					<li class="row-between">
						<a
							href={e.art === 'antwort' && e.antwortAufMailId
								? `/mails/${e.antwortAufMailId}/antworten?entwurf=${e.id}`
								: `/projekte/${p.id}/versand?entwurf=${e.id}`}
						>
							{e.betreff || '(ohne Betreff)'}
						</a>
						<div class="row small muted">
							{e.art === 'antwort' ? 'Antwort' : `${e.projektFirmaIds.length} Firma/Firmen`} · {datum(
								e.aktualisiertAm
							)}
							<form method="POST" action="?/entwurfLoeschen" use:enhance>
								<input type="hidden" name="id" value={e.id} />
								<button class="btn btn-ghost btn-sm" aria-label="Entwurf löschen">✕</button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	<!-- Status-Übersicht -->
	<section class="card">
		<div class="row-between">
			<h2>Firmen <span class="badge">{data.firmen.length}</span></h2>
			<div class="row" role="group" aria-label="Ansicht">
				<button
					class="btn btn-sm"
					aria-pressed={ansicht === 'tabelle'}
					onclick={() => (ansicht = 'tabelle')}
				>
					Tabelle
				</button>
				<button
					class="btn btn-sm"
					aria-pressed={ansicht === 'kacheln'}
					onclick={() => (ansicht = 'kacheln')}
				>
					Kacheln
				</button>
			</div>
		</div>

		<div class="statusleiste" aria-label="Firmen je Status">
			{#each data.status as s (s.id)}
				{@const n = data.firmen.filter((f) => f.statusId === s.id).length}
				{#if n > 0}
					<span class="seg" style="flex: {n}; background: {s.farbe}" title="{s.name}: {n}"></span>
				{/if}
			{/each}
		</div>

		{#if data.firmen.length === 0}
			<div class="empty">
				Noch keine Firmen im Projekt.
				<button class="link-btn" onclick={() => (hinzufuegenOffen = true)}>
					Firmen hinzufügen
				</button>
			</div>
		{:else if ansicht === 'tabelle'}
			<div class="table-wrap">
				<table class="firmen-tabelle">
					<thead>
						<tr>
							<th scope="col">Firma</th>
							<th scope="col" class="nur-breit">Gewerk</th>
							<th scope="col">Status</th>
							<th scope="col" class="nur-breit">Angefragt</th>
							<th scope="col">Hinweise</th>
						</tr>
					</thead>
					<tbody>
						{#each data.firmen as f (f.id)}
							<tr>
								<td>
									<a href="/projekte/{p.id}/firmen/{f.id}"><strong>{f.firmaName}</strong></a>
									{#if !f.hauptkontaktEmail}
										<div class="small" style="color: var(--warning)">keine E-Mail-Adresse</div>
									{/if}
								</td>
								<td class="nur-breit">{f.gewerkName ?? '–'}</td>
								<td>
									<form method="POST" action="?/status" use:enhance class="status-form">
										<input type="hidden" name="projektFirmaId" value={f.id} />
										<span class="dot" style="background: {f.statusFarbe}"></span>
										<select
											name="statusId"
											value={f.statusId}
											aria-label="Status von {f.firmaName}"
											onchange={(e) => e.currentTarget.form?.requestSubmit()}
										>
											{#each data.status as s (s.id)}<option value={s.id}>{s.name}</option>{/each}
										</select>
									</form>
								</td>
								<td class="nowrap nur-breit">{datum(f.angefragtAm)}</td>
								<td>
									<div class="row" style="gap: 0.25rem">
										{#if f.neueMails}<a
												class="badge badge-primary"
												href="/projekte/{p.id}/firmen/{f.id}"
											>
												✉ {f.neueMails} neu
											</a>{/if}
										{#if f.unzustellbar}<span class="badge badge-danger">Unzustellbar</span>{/if}
										{#if f.rueckfrageOffen}<span class="badge badge-warning">
												Rückfrage offen
											</span>{/if}
										{#if f.erinnerungAm}
											<span class="badge" class:badge-warning={f.erinnerungAm <= h}>
												Erinnerung {datum(f.erinnerungAm)}
											</span>
										{/if}
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<div class="kanban">
				{#each gruppen as g (g.status.id)}
					<div class="spalte" style="--farbe: {g.status.farbe}">
						<div class="spalte-kopf">
							<StatusBadge name={g.status.name} farbe={g.status.farbe} />
							<span class="muted small">{g.firmen.length}</span>
						</div>
						{#each g.firmen as f (f.id)}
							<a class="kachel" href="/projekte/{p.id}/firmen/{f.id}">
								<strong>{f.firmaName}</strong>
								{#if f.gewerkName}<span class="small muted">{f.gewerkName}</span>{/if}
								{#if f.neueMails}<span class="badge badge-primary">✉ {f.neueMails} neu</span>{/if}
								{#if f.unzustellbar}<span class="badge badge-danger">Unzustellbar</span>{/if}
								{#if f.rueckfrageOffen}<span class="badge badge-warning">Rückfrage</span>{/if}
							</a>
						{/each}
					</div>
				{/each}
			</div>
		{/if}
	</section>

	<Preisvergleich
		gruppen={data.vergleich.gruppen}
		kriterien={data.vergleich.kriterien}
		projektId={p.id}
	/>

	<div class="grid-2">
		<section class="card stack-sm" aria-labelledby="fristen-titel">
			<h2 id="fristen-titel">Fristen &amp; Erinnerungen</h2>
			{#if !p.antwortfrist && !hw.nachfassen.length && !hw.erinnerungen.length && !hw.ablauf.length}
				<p class="small muted" style="margin: 0">Nichts offen.</p>
			{/if}
			<ul class="list hinweise">
				{#if p.antwortfrist}
					<li>
						<span class="badge" class:badge-danger={p.antwortfrist < h}>Antwortfrist</span>
						{datum(p.antwortfrist)}
						{#if p.antwortfrist >= h}<span class="small muted">
								(noch {tageBis(p.antwortfrist)} Tag(e))
							</span>{:else}<span class="small">abgelaufen</span>{/if}
					</li>
				{/if}
				{#each hw.nachfassen as f (f.id)}
					<li class="row-between">
						<span>
							<span class="badge badge-warning">Keine Antwort</span>
							<a href="/projekte/{p.id}/firmen/{f.id}">{f.firmaName}</a>
							<span class="small muted">seit {f.tage} Tagen</span>
						</span>
						<a class="btn btn-sm" href="/projekte/{p.id}/versand?firmen={f.id}&typ=nachfassen">
							Nachfassen
						</a>
					</li>
				{/each}
				{#each hw.erinnerungen as f (f.id)}
					<li>
						<span class="badge" class:badge-warning={f.erinnerungAm <= h}>Erinnerung</span>
						<a href="/projekte/{p.id}/firmen/{f.id}">{f.firmaName}</a>
						<span class="small muted">{datum(f.erinnerungAm)}</span>
					</li>
				{/each}
				{#each hw.ablauf as a (a.pfId)}
					<li>
						<span class="badge badge-warning">Angebot läuft ab</span>
						<a href="/projekte/{p.id}/firmen/{a.pfId}">{a.firmaName}</a>
						<span class="small muted">{euro(a.bruttoCent)}, gültig bis {datum(a.gueltigBis)}</span>
					</li>
				{/each}
			</ul>
			{#if hw.nachfassen.length > 1}
				<a
					class="btn btn-sm"
					href="/projekte/{p.id}/versand?firmen={hw.nachfassen
						.map((f) => f.id)
						.join(',')}&typ=nachfassen"
				>
					Alle {hw.nachfassen.length} nachfassen
				</a>
			{/if}
			<p class="small faint" style="margin: 0">
				Hinweis „Keine Antwort“ nach {hw.nachfassTage} Tagen; nachgefasst wird nie automatisch.
			</p>
		</section>
		<section class="card stack-sm" aria-labelledby="termine-titel">
			<h2 id="termine-titel">Anstehende Termine</h2>
			{#if data.termine.length === 0}
				<p class="small muted" style="margin: 0">
					Keine Termine. Termine legst du bei der jeweiligen Firma an.
				</p>
			{:else}
				<ul class="list">
					{#each data.termine as t (t.id)}
						<li>
							<strong>{datumZeit(t.beginn)}</strong>
							<span class="badge">{t.art}</span>
							<a href="/projekte/{p.id}/firmen/{t.pfId}">{t.firmaName}</a>
							{#if t.ort}<div class="small muted">{t.ort}</div>{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<div class="grid-2">
		<div class="stack">
			{#if data.beschreibungHtml}
				<section class="card prose">
					<h2>Beschreibung</h2>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- serverseitig bereinigt -->
					{@html data.beschreibungHtml}
				</section>
			{/if}
			<Aufgaben aufgaben={data.aufgaben} />
			<Notizen notizen={data.notizen} titel="Notizen zum Projekt" />
		</div>
		<div class="stack">
			<Anhaenge
				anhaenge={data.anhaenge}
				fehler={form && 'anhangFehler' in form ? (form.anhangFehler as string) : null}
			/>
			<section class="card">
				<h2>Aktivitäten</h2>
				<Timeline eintraege={data.aktivitaeten} />
			</section>
		</div>
	</div>
</div>

<FirmenHinzufuegen
	bind:offen={hinzufuegenOffen}
	firmen={data.alleFirmen}
	gewerke={data.gewerke}
	bereitsIm={data.firmen.map((f) => ({ firmaId: f.firmaId, gewerkId: f.gewerkId }))}
	projektId={p.id}
	{vorauswahl}
/>

<style>
	.firmen-tabelle td:first-child {
		min-width: 9rem;
	}
	.fehlertext {
		color: var(--danger);
	}
	.frist-ueber {
		color: var(--danger);
		font-weight: 600;
	}
	.statusleiste {
		display: flex;
		height: 8px;
		border-radius: 4px;
		overflow: hidden;
		margin: 0.25rem 0 1rem;
		background: var(--bg-sunken);
		gap: 2px;
	}
	.status-form {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.status-form select {
		width: auto;
		padding: 0.2rem 0.4rem;
	}
	button[aria-pressed='true'] {
		background: var(--primary-soft);
		color: var(--primary);
		border-color: var(--primary);
	}
	.kanban {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(200px, 1fr);
		gap: 0.75rem;
		overflow-x: auto;
		padding-bottom: 0.5rem;
	}
	.spalte {
		background: var(--bg-sunken);
		border-radius: var(--radius);
		padding: 0.5rem;
		border-top: 3px solid var(--farbe);
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 100px;
	}
	.spalte-kopf {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.kachel {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		background: var(--bg-elev);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 0.5rem 0.6rem;
		color: var(--text);
	}
	.kachel:hover {
		border-color: var(--primary);
		text-decoration: none;
	}
</style>
