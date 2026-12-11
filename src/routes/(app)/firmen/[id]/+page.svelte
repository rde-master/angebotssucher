<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import FirmaFormular from '#lib/components/FirmaFormular.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import Notizen from '#lib/components/Notizen.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import Timeline from '#lib/components/Timeline.svelte';
	import { datum, euro, sterne } from '#lib/format.js';
	import { kontaktName } from '#lib/kontakt.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let bearbeiten = $state(false);
	let kontaktOffen = $state(false);
	type KontaktT = (typeof data.kontakte)[number];
	let kontaktAktuell = $state<Partial<KontaktT> | null>(null);

	const f = $derived(data.firma);
	let formWerte = $derived({
		name: f.name,
		anschrift: f.anschrift,
		website: f.website,
		telefon: f.telefon,
		domains: f.domains.join(', '),
		bewertung: f.bewertung,
		favorit: f.favorit,
		gewerkIds: f.gewerke.map((g) => g.id)
	});

	function kontaktBearbeiten(k: Partial<KontaktT> | null) {
		kontaktAktuell = k ?? { anrede: 'keine' };
		kontaktOffen = true;
	}
</script>

<svelte:head><title>{f.name} – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<a href="/firmen" class="small">← Firmen</a>
		<h1>
			{f.name}
			{#if f.bewertung}<span
					class="stars"
					style="font-size: 1rem"
					role="img"
					aria-label="{f.bewertung} von 5 Sternen"
				>
					{sterne(f.bewertung)}
				</span>{/if}
		</h1>
		<div class="row" style="margin-top: 0.4rem">
			{#each f.gewerke as g (g.id)}<span class="badge">{g.name}</span>{/each}
		</div>
	</div>
	<div class="row">
		<form method="POST" action="?/favorit" use:enhance>
			<input type="hidden" name="favorit" value={f.favorit ? '0' : '1'} />
			<button class="btn" aria-pressed={f.favorit}>
				{f.favorit ? '♥ Favorit' : '♡ Als Favorit'}
			</button>
		</form>
		<button class="btn" onclick={() => (bearbeiten = !bearbeiten)}>
			{bearbeiten ? 'Bearbeiten beenden' : 'Bearbeiten'}
		</button>
	</div>
</div>

{#if page.url.searchParams.get('neu')}
	<div class="alert alert-success" style="margin-bottom: 1rem">
		Firma angelegt. Füge jetzt einen Ansprechpartner mit E-Mail-Adresse hinzu.
	</div>
{/if}
{#if data.duplikate.length}
	<div class="alert alert-warning" style="margin-bottom: 1rem">
		Mögliche Duplikate:
		{#each data.duplikate as d, i (d.id)}{i ? ', ' : ''}<a href="/firmen/{d.id}">{d.name}</a>
			({d.grund}){/each}
	</div>
{/if}

<div class="grid-2">
	<div class="stack">
		{#if bearbeiten}
			<form
				method="POST"
				action="?/speichern"
				class="card stack"
				use:enhance={() =>
					async ({ result, update }) => {
						await update({ reset: false });
						if (result.type === 'success') bearbeiten = false;
					}}
			>
				<h2>Stammdaten bearbeiten</h2>
				<FirmaFormular
					gewerke={data.gewerke}
					werte={formWerte}
					fehler={(form && 'fehler' in form ? form.fehler : {}) as Record<string, string>}
				/>
				<div class="form-actions">
					<button class="btn btn-primary">Speichern</button>
					<button type="button" class="btn" onclick={() => (bearbeiten = false)}>Abbrechen</button>
				</div>
			</form>
		{:else}
			<section class="card">
				<h2>Stammdaten</h2>
				<dl class="daten">
					<dt>Telefon</dt>
					<dd>
						{#if f.telefon}<a href="tel:{f.telefon}">{f.telefon}</a>{:else}–{/if}
					</dd>
					<dt>Website</dt>
					<dd>
						{#if f.website}<a href={f.website} target="_blank" rel="noreferrer">
								{f.website}
							</a>{:else}–{/if}
					</dd>
					<dt>Anschrift</dt>
					<dd style="white-space: pre-line">{f.anschrift || '–'}</dd>
					<dt>Mail-Domains</dt>
					<dd>{f.domains.join(', ') || '–'}</dd>
				</dl>
			</section>
		{/if}

		<section class="card">
			<div class="row-between">
				<h2>Ansprechpartner</h2>
				<button class="btn btn-sm" onclick={() => kontaktBearbeiten(null)}>+ Kontakt</button>
			</div>
			{#if form && 'kontaktFehler' in form && form.kontaktFehler}
				<div class="alert alert-danger">{form.kontaktFehler}</div>
			{/if}
			{#if data.kontakte.length === 0}
				<p class="muted">
					Noch keine Ansprechpartner. Ohne Kontakt lautet die Anrede „Sehr geehrte Damen und
					Herren“.
				</p>
			{:else}
				<ul class="list">
					{#each data.kontakte as k (k.id)}
						<li class="row-between">
							<div>
								<strong>{kontaktName(k, true) || k.email}</strong>
								{#if k.hauptkontakt}<span class="badge badge-primary">Hauptkontakt</span>{/if}
								{#if k.rolle}<span class="muted small">· {k.rolle}</span>{/if}
								<div class="small">
									{#if k.email}<a href="mailto:{k.email}">{k.email}</a>{/if}
									{#if k.telefon}<span class="muted">
											· <a href="tel:{k.telefon}">{k.telefon}</a>
										</span>{/if}
								</div>
								<div class="small faint">„{k.briefanrede}“</div>
							</div>
							<div class="row">
								<button class="btn btn-sm" onclick={() => kontaktBearbeiten(k)}>Bearbeiten</button>
								<form method="POST" action="?/kontaktLoeschen" use:enhance>
									<input type="hidden" name="id" value={k.id} />
									<button
										class="btn btn-sm btn-danger"
										onclick={(e) => {
											if (!confirm('Kontakt löschen?')) e.preventDefault();
										}}
									>
										Löschen
									</button>
								</form>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="card" aria-labelledby="projekte-titel">
			<h2 id="projekte-titel">Projekte</h2>
			{#if data.projekte.length === 0}
				<p class="muted">Diese Firma ist noch in keinem Projekt.</p>
			{:else}
				<ul class="list">
					{#each data.projekte as p (p.projektFirmaId)}
						<li class="row-between">
							<div>
								<a href="/projekte/{p.projektId}/firmen/{p.projektFirmaId}">{p.projektTitel}</a>
								{#if p.gewerkName}<span class="muted small">· {p.gewerkName}</span>{/if}
								{#if p.projektStatus !== 'aktiv'}<span class="badge">{p.projektStatus}</span>{/if}
								{#if p.angefragtAm}<div class="small faint">
										angefragt am {datum(p.angefragtAm)}
									</div>{/if}
							</div>
							<div class="row">
								{#if p.bruttoCent !== null}<span class="preis">{euro(p.bruttoCent)}</span>{/if}
								<StatusBadge name={p.statusName} farbe={p.statusFarbe} />
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<div class="stack">
		<Notizen notizen={data.notizen} titel="Notizen zur Firma" />
		<section class="card">
			<h2>Aktivitäten</h2>
			<Timeline eintraege={data.aktivitaeten} mitProjekt />
		</section>
		<section class="card">
			<h2>Firma löschen</h2>
			<p class="small muted">
				Löscht die Firma mit allen Kontakten, Notizen und Zuordnungen zu Projekten.
			</p>
			<form method="POST" action="?/loeschen">
				<button
					class="btn btn-danger"
					onclick={(e) => {
						if (!confirm(`„${f.name}“ wirklich löschen?`)) e.preventDefault();
					}}
				>
					Firma löschen
				</button>
			</form>
		</section>
	</div>
</div>

<Modal
	bind:offen={kontaktOffen}
	titel={kontaktAktuell?.id ? 'Kontakt bearbeiten' : 'Kontakt hinzufügen'}
>
	<form
		method="POST"
		action="?/kontakt"
		class="stack"
		use:enhance={() =>
			async ({ result, update }) => {
				await update();
				if (result.type === 'success') kontaktOffen = false;
			}}
	>
		{#if kontaktAktuell?.id}<input type="hidden" name="id" value={kontaktAktuell.id} />{/if}
		<div class="field-row">
			<div class="field">
				<label for="k-anrede">Anrede</label>
				<select id="k-anrede" name="anrede" value={kontaktAktuell?.anrede ?? 'keine'}>
					<option value="keine">keine</option>
					<option value="herr">Herr</option>
					<option value="frau">Frau</option>
				</select>
			</div>
			<div class="field">
				<label for="k-titel">Titel</label>
				<input id="k-titel" name="titel" placeholder="Dr." value={kontaktAktuell?.titel ?? ''} />
			</div>
		</div>
		<div class="field-row">
			<div class="field">
				<label for="k-vorname">Vorname</label>
				<input id="k-vorname" name="vorname" value={kontaktAktuell?.vorname ?? ''} />
			</div>
			<div class="field">
				<label for="k-nachname">Nachname</label>
				<input id="k-nachname" name="nachname" value={kontaktAktuell?.nachname ?? ''} />
			</div>
		</div>
		<div class="field-row">
			<div class="field">
				<label for="k-email">E-Mail</label>
				<input id="k-email" name="email" type="email" value={kontaktAktuell?.email ?? ''} />
			</div>
			<div class="field">
				<label for="k-telefon">Telefon</label>
				<input id="k-telefon" name="telefon" type="tel" value={kontaktAktuell?.telefon ?? ''} />
			</div>
		</div>
		<div class="field">
			<label for="k-rolle">Rolle</label>
			<input
				id="k-rolle"
				name="rolle"
				placeholder="z. B. Inhaber, Bauleiter"
				value={kontaktAktuell?.rolle ?? ''}
			/>
		</div>
		<label class="check">
			<input type="checkbox" name="hauptkontakt" checked={kontaktAktuell?.hauptkontakt ?? false} /> Hauptkontakt
			(Empfänger von Anfragen)
		</label>
		<div class="form-actions">
			<button class="btn btn-primary">Speichern</button>
			<button type="button" class="btn" onclick={() => (kontaktOffen = false)}>Abbrechen</button>
		</div>
	</form>
</Modal>

<style>
	.preis {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.daten {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.4rem 1rem;
		margin: 0;
	}
	dt {
		color: var(--text-muted);
	}
	dd {
		margin: 0;
		overflow-wrap: anywhere;
	}
	h1 .stars {
		vertical-align: middle;
		margin-left: 0.4rem;
	}
</style>
