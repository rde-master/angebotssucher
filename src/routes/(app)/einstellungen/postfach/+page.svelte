<script lang="ts">
	import { enhance } from '$app/forms';
	import Ampel from '#lib/components/Ampel.svelte';
	import { datumZeit } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const k = $derived(data.konto);
	let ordnerListe = $derived(
		form && 'ordner' in form && form.ordner
			? form.ordner
			: k.ordner.map((p) => ({ pfad: p, name: p, spezial: null }))
	);
	const portStandard = {
		imap: { ssl: 993, starttls: 143, keine: 143 },
		smtp: { ssl: 465, starttls: 587, keine: 25 }
	};
</script>

<svelte:head><title>Postfach – Einstellungen</title></svelte:head>

<form
	method="POST"
	action="?/speichern"
	class="stack"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: false })}
>
	{#if form && 'meldung' in form}<div class="alert alert-success">{form.meldung}</div>{/if}
	{#if form && 'fehler' in form && form.fehler}
		<div class="alert alert-danger">
			{Object.values(form.fehler as Record<string, string>).join(' ')}
		</div>
	{/if}
	{#if form && 'test' in form && form.test}
		<div class="alert" class:alert-success={form.test.ok} class:alert-danger={!form.test.ok}>
			{form.test.meldung}
		</div>
	{/if}

	<section class="card stack">
		<h2>Verbindungsstatus</h2>
		<div class="grid">
			{#each [['imap', 'Empfang (IMAP)'], ['smtp', 'Versand (SMTP)']] as const as [dienst, label] (dienst)}
				{@const s = data.status[dienst]}
				<div>
					<Ampel ampel={s.ampel} {label} />
					<div class="small muted">
						Letzter Erfolg: {datumZeit(s.letzterErfolg)}
						{#if s.fehlermeldung && s.fehlversuche > 0}<br /><span style="color: var(--danger)">
								Fehler seit {datumZeit(s.fehlerSeit)}: {s.fehlermeldung}
							</span>{/if}
					</div>
				</div>
			{/each}
		</div>
		<div class="row-between">
			<p class="small muted" style="margin: 0">
				{#if data.letzterAbruf}Letzter Abruf: {datumZeit(data.letzterAbruf)} ·{/if}
				Details im <a href="/protokoll">Fehlerprotokoll</a>.
			</p>
			<button class="btn btn-sm" formaction="?/abrufen" formnovalidate>Jetzt abrufen</button>
		</div>
	</section>

	<section class="card stack">
		<h2>Absender</h2>
		<div class="field">
			<label for="absenderAdresse">
				Absenderadresse <span class="hint">Adresse des Postfachs; Testmails gehen hierhin</span>
			</label>
			<input
				id="absenderAdresse"
				name="absenderAdresse"
				type="email"
				required
				value={k.absenderAdresse}
			/>
		</div>
		<p class="small muted" style="margin: 0">
			Name und Anschrift für Platzhalter und Anzeigename: <a href="/einstellungen/absender">
				Absender & Signatur
			</a>.
		</p>
	</section>

	{#each [['imap', 'Empfang (IMAP)', k.imap], ['smtp', 'Versand (SMTP)', k.smtp]] as const as [art, titel, z] (art)}
		<fieldset class="card stack">
			<legend>{titel}</legend>
			<div class="field-row">
				<div class="field" style="grid-column: span 2">
					<label for="{art}Host">Server</label>
					<input
						id="{art}Host"
						name="{art}Host"
						placeholder={art === 'imap' ? 'imap.example.de' : 'smtp.example.de'}
						value={z.host}
					/>
				</div>
				<div class="field">
					<label for="{art}Sicherheit">Verschlüsselung</label>
					<select
						id="{art}Sicherheit"
						name="{art}Sicherheit"
						value={z.sicherheit}
						onchange={(e) => {
							const port = e.currentTarget.form?.elements.namedItem(
								`${art}Port`
							) as HTMLInputElement | null;
							if (port) port.value = String(portStandard[art][e.currentTarget.value as 'ssl']);
						}}
					>
						<option value="ssl">SSL/TLS</option>
						<option value="starttls">STARTTLS</option>
						<option value="keine">keine (nur Test)</option>
					</select>
				</div>
				<div class="field">
					<label for="{art}Port">Port</label>
					<input id="{art}Port" name="{art}Port" type="number" min="1" max="65535" value={z.port} />
				</div>
			</div>
			<div class="field-row">
				<div class="field">
					<label for="{art}Benutzer">Benutzername</label>
					<input id="{art}Benutzer" name="{art}Benutzer" autocomplete="off" value={z.benutzer} />
				</div>
				<div class="field">
					<label for="{art}Passwort">
						Passwort <span class="hint">
							{z.passwortGesetzt ? 'gespeichert – leer lassen, um es zu behalten' : 'nicht gesetzt'}
						</span>
					</label>
					<input
						id="{art}Passwort"
						name="{art}Passwort"
						type="password"
						autocomplete="new-password"
					/>
				</div>
			</div>
			<div>
				<button class="btn btn-sm" formaction="?/{art}Testen" formnovalidate>
					Verbindung testen
				</button>
				<span class="small muted">Testet die zuletzt gespeicherten Daten – vorher speichern.</span>
			</div>
		</fieldset>
	{/each}

	<fieldset class="card stack">
		<legend>Ordner</legend>
		<div class="field">
			<span style="font-weight: 500">Ordner, die nach Antworten durchsucht werden</span>
			<span class="hint small muted">
				„Verbindung testen“ bei IMAP lädt die Ordnerliste. Der Gesendet-Ordner wird nie gelesen. Die
				App verändert keine Mails im Postfach.
			</span>
			<div class="ordner">
				{#each ordnerListe as o (o.pfad)}
					<label class="check">
						<input
							type="checkbox"
							name="ordner[]"
							value={o.pfad}
							checked={k.ordner.includes(o.pfad)}
						/>
						{o.pfad}{#if o.spezial}<span class="faint small">({o.spezial})</span>{/if}
					</label>
				{/each}
			</div>
		</div>
		<label class="check">
			<input type="checkbox" name="gesendetAblegen" checked={k.gesendetAblegen} /> Gesendete Mails zusätzlich
			im „Gesendet“-Ordner des Postfachs ablegen
		</label>
		<div class="field" style="max-width: 360px">
			<label for="gesendetOrdner">
				„Gesendet“-Ordner <span class="hint">leer = automatisch erkennen</span>
			</label>
			<input
				id="gesendetOrdner"
				name="gesendetOrdner"
				list="ordner-liste"
				value={k.gesendetOrdner}
			/>
			<datalist id="ordner-liste">
				{#each ordnerListe as o (o.pfad)}<option value={o.pfad}></option>{/each}
			</datalist>
		</div>
	</fieldset>

	<fieldset class="card stack">
		<legend>Abruf & Versand</legend>
		<div class="field-row">
			<div class="field">
				<label for="abrufMinuten">Abruf alle … Minuten</label>
				<input
					id="abrufMinuten"
					name="abrufMinuten"
					type="number"
					min="1"
					max="1440"
					value={data.abrufMinuten}
				/>
			</div>
			<div class="field">
				<label for="versandPauseSekunden">Pause zwischen zwei Mails (Sek.)</label>
				<input
					id="versandPauseSekunden"
					name="versandPauseSekunden"
					type="number"
					min="0"
					max="600"
					value={data.versandPauseSekunden}
				/>
			</div>
			<div class="field">
				<label for="maxAnhangMB">Warnung ab Anhanggröße (MB)</label>
				<input
					id="maxAnhangMB"
					name="maxAnhangMB"
					type="number"
					min="1"
					max="500"
					value={data.maxAnhangMB}
				/>
			</div>
		</div>
		<label class="check">
			<input type="checkbox" name="externeBilder" checked={data.externeBilder} /> Externe Bilder in eingehenden
			Mails immer laden (sonst nur per Klick)
		</label>
	</fieldset>

	<div class="form-actions"><button class="btn btn-primary">Speichern</button></div>
</form>

<style>
	.ordner {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 0.3rem 1rem;
		margin-top: 0.3rem;
	}
</style>
