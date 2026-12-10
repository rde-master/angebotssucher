<script lang="ts">
	import Timeline from '#lib/components/Timeline.svelte';
	import { datum, datumZeit, euro, heute } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const h = heute();
	let offenGesamt = $derived(
		data.eingang +
			data.rueckfragen.length +
			data.unzustellbar.length +
			data.erinnerungen.length +
			data.nachfassen.length +
			data.aufgaben.length +
			data.ablauf.length
	);
	const pfLink = (f: { projektId: number; id: number }) =>
		`/projekte/${f.projektId}/firmen/${f.id}`;
</script>

<svelte:head><title>Start – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Übersicht</h1>
		<p class="sub">
			{#if offenGesamt}{offenGesamt} offene Punkte{:else}Alles erledigt{/if} · {datum(h)}
		</p>
	</div>
	<a class="btn btn-primary" href="/projekte/neu">+ Projekt</a>
</div>

<div class="kacheln">
	<a class="kachel card" href="/eingang" class:aktiv={data.eingang > 0}>
		<span class="zahl">{data.eingang}</span>
		<span class="small muted">Mails zum Zuordnen</span>
	</a>
	<div class="kachel card" class:aktiv={data.rueckfragen.length > 0}>
		<span class="zahl">{data.rueckfragen.length}</span>
		<span class="small muted">Offene Rückfragen</span>
	</div>
	<div class="kachel card" class:aktiv={data.nachfassen.length > 0}>
		<span class="zahl">{data.nachfassen.length}</span>
		<span class="small muted">Ohne Antwort</span>
	</div>
	<div class="kachel card" class:fehler={data.unzustellbar.length > 0}>
		<span class="zahl">{data.unzustellbar.length}</span>
		<span class="small muted">Unzustellbar</span>
	</div>
</div>

<div class="grid-2">
	<div class="stack">
		<section class="card">
			<div class="row-between">
				<h2>Aktive Projekte</h2>
				<a class="small" href="/projekte">Alle Projekte</a>
			</div>
			{#if data.projekte.length === 0}
				<p class="muted small">
					Noch keine aktiven Projekte. <a href="/projekte/neu">Projekt anlegen</a>
				</p>
			{:else}
				<ul class="list">
					{#each data.projekte as p (p.id)}
						<li class="stack-sm">
							<div class="row-between">
								<a href="/projekte/{p.id}"><strong>{p.titel}</strong></a>
								<span class="small muted">
									{p.geantwortet} von {p.angefragt} geantwortet · {p.firmen} Firmen
								</span>
							</div>
							<div
								class="fortschritt"
								role="progressbar"
								aria-label="Antworten {p.titel}"
								aria-valuemin="0"
								aria-valuemax={Math.max(p.angefragt, 1)}
								aria-valuenow={p.geantwortet}
							>
								<span style="width: {p.angefragt ? (p.geantwortet / p.angefragt) * 100 : 0}%"
								></span>
							</div>
							{#if p.antwortfrist}<span class="small" class:warn={p.antwortfrist < h}>
									Antwortfrist {datum(p.antwortfrist)}
								</span>{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="card">
			<h2>Zu erledigen</h2>
			{#if !offenGesamt}
				<p class="muted small" style="margin: 0">Nichts offen.</p>
			{/if}
			<ul class="list">
				{#each data.unzustellbar as f (f.id)}
					<li>
						<span class="badge badge-danger">Unzustellbar</span>
						<a href={pfLink(f)}>{f.firmaName}</a>
						<span class="small muted">· {f.projektTitel} · {f.grund}</span>
					</li>
				{/each}
				{#each data.rueckfragen as f (f.id)}
					<li>
						<span class="badge badge-warning">Rückfrage</span>
						<a href={pfLink(f)}>{f.firmaName}</a>
						<span class="small muted">· {f.projektTitel}</span>
					</li>
				{/each}
				{#each data.erinnerungen as f (f.id)}
					<li>
						<span class="badge badge-warning">Erinnerung</span>
						<a href={pfLink(f)}>{f.firmaName}</a>
						<span class="small muted">· {f.projektTitel} · {datum(f.erinnerungAm)}</span>
					</li>
				{/each}
				{#each data.nachfassen as f (f.id)}
					<li class="row-between">
						<span>
							<span class="badge">Keine Antwort</span>
							<a href={pfLink(f)}>{f.firmaName}</a>
							<span class="small muted">· {f.projektTitel} · seit {f.tage} Tagen</span>
						</span>
						<a
							class="btn btn-sm"
							href="/projekte/{f.projektId}/versand?firmen={f.id}&typ=nachfassen"
						>
							Nachfassen
						</a>
					</li>
				{/each}
				{#each data.aufgaben as a (a.id)}
					<li>
						<span class="badge" class:badge-warning={(a.faelligAm ?? '') <= h}>Aufgabe</span>
						<a href="/projekte/{a.projektId}">{a.text}</a>
						<span class="small muted">· {a.projektTitel} · {datum(a.faelligAm)}</span>
					</li>
				{/each}
				{#each data.ablauf as a (a.id)}
					<li>
						<span class="badge badge-warning">Angebot läuft ab</span>
						<a href={pfLink(a)}>{a.firmaName}</a>
						<span class="small muted">· {euro(a.bruttoCent)} bis {datum(a.gueltigBis)}</span>
					</li>
				{/each}
			</ul>
		</section>
	</div>

	<div class="stack">
		<section class="card">
			<h2>Nächste Termine</h2>
			{#if data.termine.length === 0}
				<p class="muted small" style="margin: 0">Keine anstehenden Termine.</p>
			{:else}
				<ul class="list">
					{#each data.termine as t (t.terminId)}
						<li>
							<strong>{datumZeit(t.beginn)}</strong>
							<span class="badge">{t.art}</span>
							<a href={pfLink(t)}>{t.firmaName}</a>
							<div class="small muted">{t.projektTitel}{t.ort ? ` · ${t.ort}` : ''}</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
		<section class="card">
			<h2>Letzte Aktivitäten</h2>
			<Timeline eintraege={data.aktivitaeten} mitProjekt />
		</section>
	</div>
</div>

<style>
	.kacheln {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 1rem;
		margin-bottom: 1rem;
	}
	.kachel {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		color: var(--text);
		text-decoration: none;
	}
	.zahl {
		font-size: 1.8rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
	}
	.kachel.aktiv {
		border-left: 4px solid var(--warning);
	}
	.kachel.fehler {
		border-left: 4px solid var(--danger);
	}
	.fortschritt {
		height: 8px;
		border-radius: 4px;
		background: var(--bg-sunken);
		overflow: hidden;
	}
	.fortschritt span {
		display: block;
		height: 100%;
		background: var(--primary);
		border-radius: 0 4px 4px 0;
	}
	.warn {
		color: var(--danger);
	}
</style>
