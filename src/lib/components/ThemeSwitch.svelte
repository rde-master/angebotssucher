<script lang="ts">
	type Theme = 'auto' | 'light' | 'dark';
	let { theme = $bindable<Theme>('auto') }: { theme?: Theme } = $props();

	const optionen: { wert: Theme; label: string; symbol: string }[] = [
		{ wert: 'light', label: 'Hell', symbol: '☀' },
		{ wert: 'auto', label: 'Automatisch', symbol: '◐' },
		{ wert: 'dark', label: 'Dunkel', symbol: '☾' }
	];

	function setzen(wert: Theme) {
		theme = wert;
		document.documentElement.dataset.theme = wert;
		document.cookie = `theme=${wert}; path=/; max-age=31536000; samesite=lax`;
	}
</script>

<div class="switch" role="radiogroup" aria-label="Farbschema">
	{#each optionen as o (o.wert)}
		<button
			type="button"
			role="radio"
			aria-checked={theme === o.wert}
			title={o.label}
			aria-label={o.label}
			onclick={() => setzen(o.wert)}
		>
			{o.symbol}
		</button>
	{/each}
</div>

<style>
	.switch {
		display: inline-flex;
		border: 1px solid var(--border);
		border-radius: 999px;
		padding: 2px;
		background: var(--bg-sunken);
	}
	button {
		border: none;
		background: transparent;
		color: var(--text-muted);
		width: 1.9rem;
		height: 1.6rem;
		border-radius: 999px;
		cursor: pointer;
		font-size: 0.9rem;
	}
	button[aria-checked='true'] {
		background: var(--bg-elev);
		color: var(--text);
		box-shadow: var(--shadow);
	}
</style>
