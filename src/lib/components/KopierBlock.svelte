<script lang="ts">
	let { text, label, hoehe = 'auto' }: { text: string; label: string; hoehe?: string } = $props();
	let kopiert = $state(false);
	let fehler = $state(false);

	async function kopieren() {
		try {
			await navigator.clipboard.writeText(text);
			kopiert = true;
			setTimeout(() => (kopiert = false), 2000);
		} catch {
			// z. B. ohne HTTPS: Inhalt markieren, damit er manuell kopiert werden kann
			fehler = true;
		}
	}
</script>

<div class="kopierblock">
	<div class="kopf">
		<span class="small muted">{label}</span>
		<button type="button" class="btn btn-sm" onclick={kopieren} aria-label="{label} kopieren">
			{kopiert ? 'Kopiert ✓' : 'Kopieren'}
		</button>
	</div>
	<!-- Scrollbarer Bereich muss per Tastatur erreichbar sein -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<pre tabindex="0" aria-label={label} style:max-height={hoehe}><code>{text}</code></pre>
	{#if fehler}
		<p class="small muted">
			Kopieren nicht möglich – bitte den Text markieren und manuell kopieren.
		</p>
	{/if}
</div>

<style>
	.kopierblock {
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		overflow: hidden;
	}
	.kopf {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		padding: 0.35rem 0.5rem 0.35rem 0.75rem;
		background: var(--bg-elev);
		border-bottom: 1px solid var(--border);
	}
	pre {
		margin: 0;
		padding: 0.75rem;
		overflow: auto;
		font-size: 0.8rem;
		line-height: 1.45;
		white-space: pre;
	}
	.kopierblock :global(p) {
		margin: 0.5rem 0.75rem;
	}
</style>
