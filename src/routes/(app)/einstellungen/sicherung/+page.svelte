<script lang="ts">
	import { dateigroesse, prozent } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const s = $derived(data.speicher);

	let datei = $state<File | null>(null);
	let fortschritt = $state<number | null>(null);
	let meldung = $state<{ art: 'ok' | 'fehler'; text: string } | null>(null);
	let laeuft = $state(false);

	function anteil(bytes: number) {
		return s.gesamt ? `${Math.max(1, Math.round((bytes / s.gesamt) * 100))}%` : '0%';
	}

	function wiederherstellen(e: SubmitEvent) {
		e.preventDefault();
		if (!datei) return;
		if (
			!confirm(
				'Alle aktuellen Daten (Projekte, Firmen, Mails, Anhänge, Einstellungen, Zugang) werden durch die Sicherung ersetzt. Der aktuelle Stand der Datenbank wird vorher unter „sicherungen/“ abgelegt. Fortfahren?'
			)
		)
			return;
		laeuft = true;
		meldung = null;
		fortschritt = 0;
		const xhr = new XMLHttpRequest();
		xhr.open('POST', '/einstellungen/sicherung/wiederherstellen');
		xhr.setRequestHeader('content-type', 'application/zip');
		xhr.setRequestHeader('x-bestaetigung', 'WIEDERHERSTELLEN');
		xhr.upload.onprogress = (ev) => {
			if (ev.lengthComputable) fortschritt = Math.round((ev.loaded / ev.total) * 100);
		};
		xhr.onload = () => {
			laeuft = false;
			fortschritt = null;
			let antwort: { ok?: boolean; fehler?: string; erstelltAm?: string } = {};
			try {
				antwort = JSON.parse(xhr.responseText) as typeof antwort;
			} catch {
				/* keine JSON-Antwort */
			}
			if (xhr.status === 200 && antwort.ok) {
				meldung = {
					art: 'ok',
					text: 'Sicherung wiederhergestellt. Die App wird neu geladen; falls nötig, mit den Zugangsdaten aus der Sicherung anmelden …'
				};
				setTimeout(() => (location.href = '/'), 2500);
			} else if (xhr.status === 413) {
				meldung = {
					art: 'fehler',
					text: 'Die Datei ist zu groß. Bitte BODY_SIZE_LIMIT in der Konfiguration erhöhen.'
				};
			} else {
				meldung = { art: 'fehler', text: antwort.fehler ?? `Fehler (HTTP ${xhr.status}).` };
			}
		};
		xhr.onerror = () => {
			laeuft = false;
			fortschritt = null;
			meldung = { art: 'fehler', text: 'Verbindung unterbrochen.' };
		};
		xhr.send(datei);
	}
</script>

<svelte:head><title>Speicher & Sicherung – Einstellungen</title></svelte:head>

<div class="stack">
	<section class="card stack" aria-labelledby="speicher-titel">
		<h2 id="speicher-titel">Speicherplatz</h2>
		{#if s.warnung && s.datentraeger}
			<div class="alert alert-warning" role="alert">
				Nur noch {prozent(s.datentraeger.freiProzent, 0)} frei auf dem Datenträger ({dateigroesse(
					s.datentraeger.frei
				)}). Bitte Platz schaffen oder alte Projekte archivieren und Anhänge löschen.
			</div>
		{/if}
		<div class="kacheln">
			<div>
				<span class="zahl">{dateigroesse(s.gesamt)}</span><span class="small muted">
					belegt insgesamt
				</span>
			</div>
			<div>
				<span class="zahl">{dateigroesse(s.datenbank)}</span><span class="small muted">
					Datenbank
				</span>
			</div>
			<div>
				<span class="zahl">{dateigroesse(s.mails)}</span><span class="small muted">Mails</span>
			</div>
			<div>
				<span class="zahl">{dateigroesse(s.anhaenge)}</span><span class="small muted">Anhänge</span>
			</div>
			{#if s.datentraeger}
				<div>
					<span class="zahl">{dateigroesse(s.datentraeger.frei)}</span>
					<span class="small muted">
						frei ({prozent(s.datentraeger.freiProzent, 0)} von {dateigroesse(
							s.datentraeger.gesamt
						)})
					</span>
				</div>
			{/if}
		</div>
		<div class="leiste" aria-hidden="true">
			<span class="db" style:width={anteil(s.datenbank)}></span>
			<span class="mails" style:width={anteil(s.mails)}></span>
			<span class="anh" style:width={anteil(s.anhaenge)}></span>
		</div>
		<p class="legende small muted" aria-hidden="true">
			<span><i class="db"></i>Datenbank</span><span><i class="mails"></i>Mails</span><span>
				<i class="anh"></i>Anhänge
			</span>
		</p>

		<h3>Je Projekt</h3>
		{#if s.projekte.length === 0}
			<p class="muted">Noch keine Projekte.</p>
		{:else}
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th scope="col">Projekt</th>
							<th scope="col">Status</th>
							<th scope="col" class="num">Dateien</th>
							<th scope="col" class="num">Belegt</th>
						</tr>
					</thead>
					<tbody>
						{#each s.projekte as p (p.id)}
							<tr>
								<td><a href="/projekte/{p.id}">{p.titel}</a></td>
								<td>{p.status}</td>
								<td class="num">{p.dateien}</td>
								<td class="num">{dateigroesse(p.bytes)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="small faint" style="margin: 0">
				Mails mit Anhängen sowie Projekt- und Angebotsdateien. Eine Datei kann in mehreren Projekten
				vorkommen.
			</p>
		{/if}
	</section>

	<section class="card stack" aria-labelledby="backup-titel">
		<h2 id="backup-titel">Backup</h2>
		<p style="margin: 0">
			Ein ZIP mit einer konsistenten Kopie der Datenbank und allen Mails und Anhängen. Es enthält
			auch die verschlüsselten Zugangsdaten – zum Wiederherstellen wird dasselbe <code>
				APP_SECRET
			</code>
			benötigt. Sicher aufbewahren.
		</p>
		<div>
			<a class="btn btn-primary" href="/einstellungen/sicherung/download" download>
				Backup herunterladen
			</a>
		</div>
	</section>

	<section class="card stack" aria-labelledby="restore-titel">
		<h2 id="restore-titel">Wiederherstellen</h2>
		<p style="margin: 0">
			Ersetzt alle aktuellen Daten durch eine Sicherung. Vorher wird der aktuelle Stand der
			Datenbank automatisch unter <code>sicherungen/</code> abgelegt. Danach gelten die Zugangsdaten aus
			der Sicherung.
		</p>
		{#if meldung}
			<div
				class="alert {meldung.art === 'ok' ? 'alert-success' : 'alert-danger'}"
				role={meldung.art === 'ok' ? 'status' : 'alert'}
			>
				{meldung.text}
			</div>
		{/if}
		<form class="zeile" onsubmit={wiederherstellen}>
			<div class="field">
				<label for="backup-datei">Backup-Datei (.zip)</label>
				<input
					id="backup-datei"
					type="file"
					accept=".zip,application/zip"
					required
					onchange={(e) => (datei = e.currentTarget.files?.[0] ?? null)}
				/>
			</div>
			<button class="btn btn-danger" disabled={!datei || laeuft}>
				{laeuft ? 'Stelle wieder her …' : 'Wiederherstellen'}
			</button>
		</form>
		{#if fortschritt !== null}
			<progress max="100" value={fortschritt} aria-label="Hochladen">{fortschritt} %</progress>
		{/if}
	</section>
</div>

<style>
	.kacheln {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
		gap: 0.75rem;
	}
	.kacheln div {
		display: flex;
		flex-direction: column;
	}
	.zahl {
		font-size: 1.25rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.leiste {
		display: flex;
		gap: 2px;
		height: 10px;
		border-radius: 5px;
		overflow: hidden;
		background: var(--border);
	}
	.db,
	.legende i.db {
		background: light-dark(#1d4ed8, #60a5fa);
	}
	.mails,
	.legende i.mails {
		background: light-dark(#0f766e, #2dd4bf);
	}
	.anh,
	.legende i.anh {
		background: light-dark(#b45309, #fbbf24);
	}
	.legende {
		display: flex;
		gap: 1rem;
		margin: 0;
	}
	.legende i {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 2px;
		margin-right: 0.35rem;
		vertical-align: -1px;
	}
	h3 {
		font-size: 0.95rem;
		margin: 0.5rem 0 0;
	}
	.num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}
	.zeile {
		display: flex;
		gap: 0.75rem;
		align-items: flex-end;
		flex-wrap: wrap;
	}
	.zeile .field {
		margin: 0;
	}
	progress {
		width: 100%;
	}
</style>
