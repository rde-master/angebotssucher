<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let kopiert = $state(false);
	const feedUrl = $derived(form && 'feedUrl' in form ? (form.feedUrl as string) : null);
	const webcalUrl = $derived(feedUrl?.replace(/^https?:/, 'webcal:') ?? null);

	async function kopieren() {
		if (!feedUrl) return;
		await navigator.clipboard.writeText(feedUrl);
		kopiert = true;
		setTimeout(() => (kopiert = false), 2000);
	}
</script>

<svelte:head><title>Kalender – Einstellungen</title></svelte:head>

<section class="card stack">
	<h2>Kalender-Abo (ICS)</h2>
	<p class="small muted" style="margin: 0">
		Termine, Antwortfristen, Erinnerungen, ablaufende Angebote und Aufgaben mit Fälligkeit als
		abonnierbarer Kalender, z. B. für den iPhone-Kalender (Einstellungen → Kalender → Accounts →
		Kalenderabo hinzufügen) oder Outlook. Die Adresse enthält einen geheimen Schlüssel und wird nur
		einmal angezeigt.
	</p>

	{#if form && 'abgeschaltet' in form}
		<div class="alert alert-success" role="status">Kalender-Abo abgeschaltet.</div>
	{/if}

	{#if feedUrl}
		<div class="alert alert-success stack-sm" role="status">
			<strong>Neue Abo-Adresse – jetzt kopieren, sie wird nicht wieder angezeigt:</strong>
			<div class="row">
				<input
					readonly
					value={feedUrl}
					aria-label="Abo-Adresse"
					onfocus={(e) => e.currentTarget.select()}
				/>
				<button type="button" class="btn btn-sm" onclick={kopieren}>
					{kopiert ? 'Kopiert ✓' : 'Kopieren'}
				</button>
			</div>
			{#if webcalUrl}<a href={webcalUrl}>Direkt im Kalender abonnieren</a>{/if}
		</div>
	{/if}

	<p>
		Status: {#if data.aktiv}<strong>aktiv</strong>{:else}<strong>aus</strong>{/if}
	</p>

	<div class="row">
		<form method="POST" action="?/erzeugen" use:enhance>
			<button
				class="btn btn-primary"
				onclick={(e) => {
					if (
						data.aktiv &&
						!confirm('Neue Adresse erzeugen? Die bisherige funktioniert danach nicht mehr.')
					)
						e.preventDefault();
				}}
			>
				{data.aktiv ? 'Neue Adresse erzeugen' : 'Kalender-Abo einschalten'}
			</button>
		</form>
		{#if data.aktiv}
			<form method="POST" action="?/abschalten" use:enhance>
				<button class="btn btn-ghost">Abschalten</button>
			</form>
		{/if}
	</div>
</section>

<style>
	.row input {
		flex: 1;
		min-width: 0;
		font-family: var(--font-mono, monospace);
		font-size: 0.85rem;
	}
</style>
