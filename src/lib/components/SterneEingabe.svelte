<script lang="ts">
	let {
		name,
		wert = $bindable<number | null>(null),
		label = 'Bewertung'
	}: { name: string; wert?: number | null; label?: string } = $props();
	const id = $props.id();
</script>

<fieldset class="sterne" aria-label={label}>
	<legend class="visually-hidden">{label}</legend>
	<input type="hidden" {name} value={wert ?? ''} />
	{#each [1, 2, 3, 4, 5] as n (n)}
		<button
			type="button"
			class:an={wert !== null && n <= wert}
			aria-pressed={wert === n}
			aria-label="{n} von 5 Sternen"
			id="{id}-{n}"
			onclick={() => (wert = wert === n ? null : n)}
		>
			★
		</button>
	{/each}
	{#if wert}<button type="button" class="link-btn small" onclick={() => (wert = null)}>
			zurücksetzen
		</button>{/if}
</fieldset>

<style>
	.sterne {
		border: none;
		padding: 0;
		display: inline-flex;
		align-items: center;
		gap: 0.1rem;
	}
	button:not(.link-btn) {
		background: none;
		border: none;
		font-size: 1.35rem;
		line-height: 1;
		cursor: pointer;
		color: var(--border-strong);
		padding: 0 0.05rem;
	}
	button.an {
		color: #f59e0b;
	}
	.link-btn {
		margin-left: 0.5rem;
	}
</style>
