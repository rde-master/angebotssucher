<script lang="ts">
	import { enhance } from '$app/forms';
	import KopierBlock from '#lib/components/KopierBlock.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>iPhone-Widget – Einstellungen</title></svelte:head>

<section class="card stack">
	<h2>iPhone-Widget (Scriptable)</h2>
	<p style="margin: 0">
		Zeigt auf dem Homescreen, wie viele Firmen noch nicht geantwortet haben, Mails im Eingang,
		offene Rückfragen und die nächsten Termine. Tippen öffnet die App. Größen: klein und mittel.
	</p>
	<ol class="small">
		<li>Die kostenlose App <strong>Scriptable</strong> aus dem App Store installieren.</li>
		<li>Hier „Skript erzeugen“ wählen und das Skript kopieren.</li>
		<li>In Scriptable mit „+“ ein neues Skript anlegen, einfügen, Namen vergeben.</li>
		<li>
			Auf dem Homescreen ein Scriptable-Widget (klein oder mittel) hinzufügen, gedrückt halten →
			„Widget bearbeiten“ → Script auswählen.
		</li>
	</ol>
	<p class="alert alert-warning small" style="margin: 0">
		Das Widget funktioniert nur, wenn das iPhone die App erreicht – also im Heimnetz oder per
		Tailscale.
	</p>

	{#if form?.skript}
		<div class="stack-sm" role="status">
			<p style="margin: 0">
				<strong>Skript für {form.basis} – jetzt kopieren.</strong> Der darin enthaltene Token wird
				nicht wieder angezeigt; er lässt sich unter <a href="/einstellungen/api">API &amp; MCP</a> widerrufen.
			</p>
			<KopierBlock label="Scriptable-Skript" text={form.skript} hoehe="24rem" />
		</div>
	{/if}

	<form method="POST" action="?/erzeugen" use:enhance>
		<button class="btn btn-primary">
			{form?.skript ? 'Neues Skript erzeugen' : 'Skript erzeugen'}
		</button>
		{#if data.widgetTokens > 0}
			<span class="small muted">
				Aktive Widget-Tokens: {data.widgetTokens}. Jedes Erzeugen legt einen neuen Token an.
			</span>
		{/if}
	</form>
</section>
