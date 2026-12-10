<script lang="ts">
	import { enhance } from '$app/forms';
	import AngebotFelder from '#lib/components/AngebotFelder.svelte';
	import Modal from '#lib/components/Modal.svelte';
	import Notizen from '#lib/components/Notizen.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import Timeline from '#lib/components/Timeline.svelte';
	import { dateigroesse, datum, datumZeit, euro, heute, sterne } from '#lib/format.js';
	import { kontaktName } from '#lib/kontakt.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const pf = $derived(data.pf);
	const h = heute();
	let letzteAusgehende = $derived(
		[...data.verlauf].reverse().find((m) => m.richtung === 'aus' && m.versandStatus === 'gesendet')
	);
	type AngebotT = (typeof data.angebote)[number];
	type TerminT = (typeof data.termine)[number];
	type KriteriumT = (typeof data.kriterien)[number];
	let angebotModal = $state(false);
	let angebotAktuell = $state<AngebotT | null>(null);
	let terminModal = $state(false);
	let terminAktuell = $state<TerminT | null>(null);

	function angebotOeffnen(a: AngebotT | null) {
		angebotAktuell = a;
		angebotModal = true;
	}
	function terminOeffnen(t: TerminT | null) {
		terminAktuell = t;
		terminModal = true;
	}
	const artLabel = (art: string) => data.terminArten.find((a) => a.wert === art)?.label ?? art;
	function kriteriumText(k: KriteriumT, v: string | number | null | undefined): string {
		if (v === null || v === undefined || v === '') return '–';
		if (k.typ === 'bewertung') return sterne(Number(v));
		if (k.typ === 'datum') return datum(String(v));
		return String(v);
	}
	let formFehler = $derived(
		form && 'fehler' in form && typeof form.fehler === 'object' && form.fehler
			? (form.fehler as Record<string, string>)
			: {}
	);

	const ART: Record<string, string> = {
		anfrage: 'Anfrage',
		nachfassen: 'Nachfassen',
		absage: 'Absage',
		auftrag: 'Auftrag',
		antwort: 'Antwort',
		sonstiges: 'Mail'
	};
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
	<div class="row">
		{#if pf.angefragtAm}
			<a class="btn" href="/projekte/{pf.projektId}/versand?firmen={pf.id}&typ=nachfassen">
				Nachfassen
			</a>
		{/if}
		<a
			class="btn btn-primary"
			href="/projekte/{pf.projektId}/versand?firmen={pf.id}&typ={pf.angefragtAm
				? 'sonstiges'
				: 'anfrage'}"
		>
			Mail schreiben
		</a>
	</div>
</div>

{#if data.gesendet}
	<div class="alert alert-success" role="status" style="margin-bottom: 1rem">
		Die Antwort wurde in die Warteschlange gelegt und wird gleich gesendet.
	</div>
{/if}
{#if form && 'fehler' in form && typeof form.fehler === 'string'}
	<div class="alert alert-danger" role="alert" style="margin-bottom: 1rem">{form.fehler}</div>
{/if}
{#if form && 'erneutOk' in form}
	<div class="alert alert-success" role="status" style="margin-bottom: 1rem">
		Die Mail wird erneut gesendet.
	</div>
{/if}

{#if pf.unzustellbar}
	<div class="alert alert-danger stack-sm" style="margin-bottom: 1rem">
		<div>
			<strong>Unzustellbar:</strong>
			{pf.unzustellbar.grund}
			{#if pf.unzustellbar.adresse}(Adresse: {pf.unzustellbar.adresse}){/if} · {datumZeit(
				pf.unzustellbar.am
			)}
		</div>
		{#if letzteAusgehende}
			<form method="POST" action="?/erneutSenden" use:enhance class="row">
				<input type="hidden" name="mailId" value={letzteAusgehende.id} />
				<label for="erneut-an" class="small">„{letzteAusgehende.betreff}“ erneut senden an</label>
				<input
					id="erneut-an"
					name="an"
					value={pf.hauptkontaktEmail ?? ''}
					style="max-width: 18rem"
					required
				/>
				<button class="btn btn-sm">Erneut senden</button>
			</form>
			<p class="small" style="margin: 0">
				Tipp: Erst die Adresse beim <a href="/firmen/{pf.firmaId}">Kontakt</a> korrigieren.
			</p>
		{/if}
		<form method="POST" action="?/unzustellbarEntfernen" use:enhance>
			<button class="link-btn small">Markierung entfernen</button>
		</form>
	</div>
{/if}
{#if pf.rueckfrageOffen}
	<div class="alert alert-warning row-between" style="margin-bottom: 1rem">
		<span>
			<strong>Rückfrage offen:</strong> Die Firma wartet auf eine Antwort.
			{#if pf.rueckfrageMailId}<a href="/mails/{pf.rueckfrageMailId}">Zur Mail</a>{/if}
		</span>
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
			<div class="row-between">
				<h2>Angebote</h2>
				<button class="btn btn-sm" type="button" onclick={() => angebotOeffnen(null)}>
					+ Angebot
				</button>
			</div>
			{#if data.angebote.length === 0}
				<p class="small muted" style="margin: 0">
					Noch kein Angebot. Im Mailverlauf lässt sich ein Anhang per „Als Angebot markieren“
					übernehmen.
				</p>
			{:else}
				<ul class="list">
					{#each data.angebote as a (a.id)}
						<li class:alt={!a.aktuell}>
							<div class="row-between">
								<div>
									<strong>{euro(a.bruttoCent)}</strong>
									<span class="muted">brutto · {a.bezeichnung}</span>
									{#if a.aktuell}<span class="badge badge-primary">aktuell</span>{/if}
									{#if a.gueltigBis && a.gueltigBis < h}<span class="badge badge-danger">
											abgelaufen
										</span>{/if}
								</div>
								<div class="row">
									<button type="button" class="link-btn small" onclick={() => angebotOeffnen(a)}>
										Bearbeiten
									</button>
									{#if !a.aktuell}
										<form method="POST" action="?/angebotAktuell" use:enhance>
											<input type="hidden" name="angebotId" value={a.id} />
											<button class="link-btn small">Als aktuell markieren</button>
										</form>
									{/if}
									<form method="POST" action="?/angebotLoeschen" use:enhance>
										<input type="hidden" name="angebotId" value={a.id} />
										<button
											class="link-btn small danger"
											onclick={(e) => {
												if (!confirm('Angebot löschen? Die Datei bleibt in der Mail erhalten.'))
													e.preventDefault();
											}}
										>
											Löschen
										</button>
									</form>
								</div>
							</div>
							<div class="small muted">
								{#if a.datum}vom {datum(a.datum)}{/if}
								{#if a.gueltigBis}· gültig bis {datum(a.gueltigBis)}{/if}
								{#if a.nettoCent !== null}· netto {euro(a.nettoCent)}{/if}
							</div>
							{#if data.kriterien.some((k) => a.kriterien[k.schluessel] != null)}
								<dl class="kriterien small">
									{#each data.kriterien.filter((k) => a.kriterien[k.schluessel] != null) as k (k.schluessel)}
										<dt>{k.name}</dt>
										<dd>{kriteriumText(k, a.kriterien[k.schluessel])}</dd>
									{/each}
								</dl>
							{/if}
							{#each a.dateien as d (d.id)}
								<a class="small" href="/dateien/{d.id}" target="_blank" rel="noopener">
									📄 {d.name}
								</a>
							{/each}
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section class="card">
			<div class="row-between">
				<h2>Termine</h2>
				<button class="btn btn-sm" type="button" onclick={() => terminOeffnen(null)}>
					+ Termin
				</button>
			</div>
			{#if data.termine.length === 0}
				<p class="small muted" style="margin: 0">Keine Termine.</p>
			{:else}
				<ul class="list">
					{#each data.termine as t (t.id)}
						<li class:alt={t.beginn.slice(0, 10) < h}>
							<div class="row-between">
								<div>
									<strong>{datumZeit(t.beginn)}</strong>
									<span class="badge">{artLabel(t.art)}</span>
								</div>
								<div class="row">
									<button type="button" class="link-btn small" onclick={() => terminOeffnen(t)}>
										Bearbeiten
									</button>
									<form method="POST" action="?/terminLoeschen" use:enhance>
										<input type="hidden" name="terminId" value={t.id} />
										<button
											class="link-btn small danger"
											onclick={(e) => {
												if (!confirm('Termin löschen?')) e.preventDefault();
											}}
										>
											Löschen
										</button>
									</form>
								</div>
							</div>
							{#if t.ort || t.notiz}<div class="small muted">
									{[t.ort, t.notiz].filter(Boolean).join(' · ')}
								</div>{/if}
						</li>
					{/each}
				</ul>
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
			<h2>Mailverlauf</h2>
			{#if data.verlauf.length === 0}
				<p class="small muted" style="margin: 0">Noch keine Mails.</p>
			{:else}
				<ol class="verlauf">
					{#each data.verlauf as m (m.id)}
						<li class={m.richtung} class:neu={m.richtung === 'ein' && !m.gelesen}>
							<div class="row-between">
								<span class="small muted">
									{m.richtung === 'aus' ? `↗ An ${m.an.join(', ')}` : `↙ Von ${m.vonName || m.von}`}
									· {datumZeit(m.datum)}
								</span>
								<span class="row">
									{#if m.richtung === 'aus' && m.art}<span class="badge">{ART[m.art]}</span>{/if}
									{#if m.richtung === 'ein' && !m.gelesen}<span class="badge badge-primary">
											neu
										</span>{/if}
									{#if m.automatisch}<span class="badge badge-warning">
											Automatische Antwort{#if m.rueckkehrAm}&nbsp;· zurück {datum(
													m.rueckkehrAm
												)}{/if}
										</span>{/if}
									{#if m.unzustellbar}<span class="badge badge-danger">Unzustellbar</span>{/if}
									{#if m.versandStatus === 'warteschlange' || m.versandStatus === 'sendet'}<span
											class="badge badge-warning"
										>
											wird gesendet
										</span>{/if}
									{#if m.versandStatus === 'fehler'}<span
											class="badge badge-danger"
											title={m.fehler}
										>
											Fehler
										</span>{/if}
								</span>
							</div>
							<a href="/mails/{m.id}" class="betreff">{m.betreff || '(ohne Betreff)'}</a>
							{#if m.vorschau}<p class="small vorschau">{m.vorschau}</p>{/if}
							{#if m.anhaenge.length || m.notizen}
								<div class="row small">
									{#each m.anhaenge as a (a.id)}
										<a href="/dateien/{a.id}" target="_blank" rel="noopener" class="anhang">
											📎 {a.name} <span class="faint">({dateigroesse(a.groesse)})</span>
										</a>
									{/each}
									{#if m.notizen}<span class="faint">🗒 {m.notizen} Notiz(en)</span>{/if}
								</div>
							{/if}
							{#if m.richtung === 'ein' && !m.unzustellbar}
								<div class="row small">
									<a href="/mails/{m.id}/antworten">Antworten</a>
									<a href="/mails/{m.id}">Öffnen</a>
								</div>
							{/if}
						</li>
					{/each}
				</ol>
			{/if}
		</section>
		<section class="card">
			<h2>Aktivitäten</h2>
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

<Modal
	bind:offen={angebotModal}
	titel={angebotAktuell ? 'Angebot bearbeiten' : 'Angebot erfassen'}
	breit
>
	{#key angebotAktuell}
		<form
			method="POST"
			action="?/angebotSpeichern"
			enctype="multipart/form-data"
			class="stack"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false });
					if (result.type === 'success') angebotModal = false;
				}}
		>
			{#if angebotAktuell}<input type="hidden" name="angebotId" value={angebotAktuell.id} />{/if}
			<AngebotFelder
				werte={angebotAktuell ?? { datum: h }}
				fehler={formFehler}
				kriterien={data.kriterien}
				mitStatus={!angebotAktuell}
				id="angebot-{angebotAktuell?.id ?? 'neu'}"
			/>
			<div class="field">
				<label for="angebot-datei">
					Angebots-PDF hinzufügen <span class="hint">optional</span>
				</label>
				<input
					id="angebot-datei"
					name="datei"
					type="file"
					accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"
				/>
			</div>
			<div class="row">
				<button class="btn btn-primary">Speichern</button>
				<button type="button" class="btn" onclick={() => (angebotModal = false)}>Abbrechen</button>
			</div>
		</form>
	{/key}
</Modal>

<Modal bind:offen={terminModal} titel={terminAktuell ? 'Termin bearbeiten' : 'Termin anlegen'}>
	{#key terminAktuell}
		<form
			method="POST"
			action="?/terminSpeichern"
			class="stack"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false });
					if (result.type === 'success') terminModal = false;
				}}
		>
			{#if terminAktuell}<input type="hidden" name="terminId" value={terminAktuell.id} />{/if}
			<div class="grid-2">
				<div class="field">
					<label for="termin-art">Art</label>
					<select id="termin-art" name="art" value={terminAktuell?.art ?? 'besichtigung'}>
						{#each data.terminArten as a (a.wert)}<option value={a.wert}>{a.label}</option>{/each}
					</select>
				</div>
				<div class="field">
					<label for="termin-beginn">Datum und Uhrzeit</label>
					<input
						id="termin-beginn"
						name="beginn"
						type="datetime-local"
						required
						value={terminAktuell?.beginn ?? ''}
						aria-invalid={!!formFehler.beginn}
					/>
					{#if formFehler.beginn}<span class="error">{formFehler.beginn}</span>{/if}
				</div>
			</div>
			<div class="grid-2">
				<div class="field">
					<label for="termin-dauer">Dauer (Minuten) <span class="hint">optional</span></label>
					<input
						id="termin-dauer"
						name="dauerMinuten"
						type="number"
						min="5"
						step="5"
						value={terminAktuell?.dauerMinuten ?? ''}
					/>
				</div>
				<div class="field">
					<label for="termin-ort">Ort</label>
					<input
						id="termin-ort"
						name="ort"
						value={terminAktuell?.ort ?? data.projekt.adresse ?? ''}
					/>
				</div>
			</div>
			<div class="field">
				<label for="termin-notiz">Notiz</label>
				<textarea id="termin-notiz" name="notiz" rows="2">{terminAktuell?.notiz ?? ''}</textarea>
			</div>
			<div class="row">
				<button class="btn btn-primary">Speichern</button>
				<button type="button" class="btn" onclick={() => (terminModal = false)}>Abbrechen</button>
			</div>
		</form>
	{/key}
</Modal>

<style>
	.kriterien {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: 0.1rem 0.75rem;
		margin: 0.3rem 0 0;
	}
	.kriterien dt {
		color: var(--text-muted);
	}
	.kriterien dd {
		margin: 0;
	}
	.verlauf {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.6rem;
	}
	.verlauf li {
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 0.6rem 0.75rem;
		display: grid;
		gap: 0.25rem;
	}
	.verlauf li.ein {
		border-left: 3px solid var(--primary);
	}
	.verlauf li.aus {
		background: var(--bg-sunken);
	}
	.verlauf li.neu .betreff {
		font-weight: 700;
	}
	.betreff {
		font-weight: 500;
	}
	.vorschau {
		margin: 0;
		color: var(--text-muted);
		overflow-wrap: anywhere;
	}
	.anhang {
		max-width: 100%;
		overflow-wrap: anywhere;
	}
	li.alt {
		opacity: 0.75;
	}
	.danger {
		color: var(--danger);
	}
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
