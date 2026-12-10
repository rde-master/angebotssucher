<script lang="ts">
	import { enhance } from '$app/forms';
	import { datumZeit } from '#lib/format.js';

	type Notiz = {
		id: number;
		text: string;
		html: string;
		quelle: string;
		erstelltAm: string;
		aktualisiertAm: string;
	};
	let {
		notizen,
		titel = 'Notizen',
		aktionPrefix = '',
		kompakt = false
	}: { notizen: Notiz[]; titel?: string; aktionPrefix?: string; kompakt?: boolean } = $props();

	let bearbeiten = $state<number | null>(null);
	let neu = $state('');
</script>

<section class:card={!kompakt} class="notizen">
	{#if titel}<h2>{titel}</h2>{/if}
	<form
		method="POST"
		action="?/{aktionPrefix}notizAnlegen"
		class="stack-sm"
		use:enhance={() =>
			async ({ update, result }) => {
				await update({ reset: false });
				if (result.type === 'success') neu = '';
			}}
	>
		<label class="visually-hidden" for="neue-notiz-{aktionPrefix}">Neue Notiz</label>
		<textarea
			id="neue-notiz-{aktionPrefix}"
			name="text"
			rows="2"
			placeholder="Notiz hinzufügen (Markdown möglich) …"
			bind:value={neu}
			style="min-height: 3.2rem"></textarea>
		{#if neu.trim()}<div><button class="btn btn-sm btn-primary">Notiz speichern</button></div>{/if}
	</form>

	{#if notizen.length}
		<ul class="list">
			{#each notizen as n (n.id)}
				<li>
					{#if bearbeiten === n.id}
						<form
							method="POST"
							action="?/{aktionPrefix}notizSpeichern"
							class="stack-sm"
							use:enhance={() =>
								async ({ update }) => {
									await update();
									bearbeiten = null;
								}}
						>
							<input type="hidden" name="id" value={n.id} />
							<textarea name="text" rows="4" aria-label="Notiz bearbeiten">{n.text}</textarea>
							<div class="row">
								<button class="btn btn-sm btn-primary">Speichern</button>
								<button type="button" class="btn btn-sm" onclick={() => (bearbeiten = null)}>
									Abbrechen
								</button>
							</div>
						</form>
					{:else}
						<div class="prose">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- serverseitig bereinigt -->
							{@html n.html}
						</div>
						<div class="row small faint">
							<span title="Erstellt">{datumZeit(n.erstelltAm)}</span>
							{#if n.aktualisiertAm !== n.erstelltAm}<span>· bearbeitet</span>{/if}
							{#if n.quelle === 'ki'}<span class="badge badge-primary">über KI</span>{/if}
							<span class="spacer"></span>
							<button class="link-btn" type="button" onclick={() => (bearbeiten = n.id)}>
								Bearbeiten
							</button>
							<form method="POST" action="?/{aktionPrefix}notizLoeschen" use:enhance>
								<input type="hidden" name="id" value={n.id} />
								<button
									class="link-btn"
									style="color: var(--danger)"
									onclick={(e) => {
										if (!confirm('Notiz löschen?')) e.preventDefault();
									}}
								>
									Löschen
								</button>
							</form>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.notizen :global(.prose p:last-child) {
		margin-bottom: 0.2rem;
	}
	ul {
		margin-top: 0.5rem;
	}
</style>
