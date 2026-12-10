<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	type KriteriumTyp = (typeof data.kriterien)[number]['typ'];
	type Zeile = { schluessel: string | null; name: string; typ: KriteriumTyp; uid: number };
	let naechsteUid = 0;
	const zeilenAus = (liste: typeof data.kriterien): Zeile[] =>
		liste.map((k) => ({ ...k, uid: naechsteUid++ }));

	// Reihenfolge/Anzahl lokal; die Feldwerte stehen in den Formularfeldern (nach DOM-Reihenfolge
	// ausgewertet). Nach dem Speichern aus den Serverdaten neu aufgebaut.
	let zeilen = $derived<Zeile[]>(zeilenAus(data.kriterien));

	function verschieben(i: number, um: number) {
		const z = [...zeilen];
		[z[i], z[i + um]] = [z[i + um], z[i]];
		zeilen = z;
	}
	function hinzufuegen() {
		zeilen = [...zeilen, { schluessel: null, name: '', typ: 'text', uid: naechsteUid++ }];
	}
	const fehler = $derived(
		form && 'fehler' in form ? (form.fehler as Record<string, string>) : undefined
	);
</script>

<svelte:head><title>Angebote – Einstellungen</title></svelte:head>

<div class="stack">
	<section class="card stack">
		<h2>Weitere Kriterien je Angebot</h2>
		<p class="small muted" style="margin: 0">
			Neben dem Preis lassen sich je Angebot diese Angaben erfassen. Sie erscheinen im
			Angebotsformular und in der Vergleichstabelle. Umbenennen behält bereits erfasste Werte.
		</p>
		{#if form && 'kriterienGespeichert' in form}
			<div class="alert alert-success" role="status">Kriterien gespeichert.</div>
		{/if}
		{#if form && 'kriterienFehler' in form}
			<div class="alert alert-danger" role="alert">{form.kriterienFehler}</div>
		{/if}
		<form
			method="POST"
			action="?/kriterien"
			class="stack"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
		>
			{#if zeilen.length === 0}<p class="muted">Keine weiteren Kriterien.</p>{/if}
			<ol class="kriterien">
				{#each zeilen as z, i (z.uid)}
					<li class="zeile">
						<input type="hidden" name="schluessel" value={z.schluessel ?? ''} />
						<input
							name="name"
							value={z.name}
							aria-label="Name des Kriteriums {i + 1}"
							placeholder="z. B. Garantie"
							maxlength="60"
							required
						/>
						<select name="typ" value={z.typ} aria-label="Art des Kriteriums {i + 1}">
							{#each data.typen as t (t.typ)}<option value={t.typ}>{t.label}</option>{/each}
						</select>
						<button
							type="button"
							class="btn btn-sm btn-ghost"
							disabled={i === 0}
							aria-label="Kriterium {i + 1} nach oben"
							onclick={() => verschieben(i, -1)}
						>
							↑
						</button>
						<button
							type="button"
							class="btn btn-sm btn-ghost"
							disabled={i === zeilen.length - 1}
							aria-label="Kriterium {i + 1} nach unten"
							onclick={() => verschieben(i, 1)}
						>
							↓
						</button>
						<button
							type="button"
							class="btn btn-sm btn-danger"
							aria-label="Kriterium {i + 1} entfernen"
							onclick={() => (zeilen = zeilen.filter((x) => x.uid !== z.uid))}
						>
							Entfernen
						</button>
					</li>
				{/each}
			</ol>
			<div class="row">
				<button
					type="button"
					class="btn btn-sm"
					onclick={hinzufuegen}
					disabled={zeilen.length >= 20}
				>
					+ Kriterium
				</button>
				<span class="spacer"></span>
				<button class="btn btn-primary">Kriterien speichern</button>
			</div>
		</form>
	</section>

	<section class="card stack">
		<h2>Erinnerungen</h2>
		{#if form && 'fristenGespeichert' in form}
			<div class="alert alert-success" role="status">Gespeichert.</div>
		{/if}
		<form
			method="POST"
			action="?/fristen"
			class="stack"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
		>
			<div class="field-row">
				<div class="field">
					<label for="nachfassenTage">Nachfassen vorschlagen nach (Tagen ohne Antwort)</label>
					<input
						id="nachfassenTage"
						name="nachfassenTage"
						type="number"
						min="1"
						max="90"
						value={data.nachfassenTage}
						aria-invalid={!!fehler?.nachfassenTage}
					/>
					{#if fehler?.nachfassenTage}<p class="error">{fehler.nachfassenTage}</p>{/if}
				</div>
				<div class="field">
					<label for="angebotAblaufTage">Hinweis vor Ablauf eines Angebots (Tage)</label>
					<input
						id="angebotAblaufTage"
						name="angebotAblaufTage"
						type="number"
						min="1"
						max="90"
						value={data.angebotAblaufTage}
						aria-invalid={!!fehler?.angebotAblaufTage}
					/>
					{#if fehler?.angebotAblaufTage}<p class="error">{fehler.angebotAblaufTage}</p>{/if}
				</div>
			</div>
			<div class="form-actions"><button class="btn btn-primary">Speichern</button></div>
		</form>
	</section>
</div>

<style>
	.kriterien {
		margin: 0;
		padding-left: 1.4rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.zeile {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		flex-wrap: wrap;
	}
	.zeile input {
		max-width: 260px;
	}
	.zeile select {
		width: auto;
	}
</style>
