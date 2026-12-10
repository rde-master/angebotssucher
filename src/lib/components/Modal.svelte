<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		offen = $bindable(false),
		titel,
		children,
		breit = false
	}: { offen?: boolean; titel: string; children: Snippet; breit?: boolean } = $props();
	let dialog: HTMLDialogElement | undefined = $state();

	$effect(() => {
		if (!dialog) return;
		if (offen && !dialog.open) dialog.showModal();
		if (!offen && dialog.open) dialog.close();
	});
</script>

<dialog
	bind:this={dialog}
	onclose={() => (offen = false)}
	aria-label={titel}
	style={breit ? 'max-width: min(1000px, 96vw)' : ''}
>
	<div class="row-between kopf">
		<h2>{titel}</h2>
		<button
			type="button"
			class="btn btn-ghost btn-sm"
			aria-label="Schließen"
			onclick={() => (offen = false)}
		>
			✕
		</button>
	</div>
	{#if offen}{@render children()}{/if}
</dialog>

<style>
	.kopf {
		margin-bottom: 0.75rem;
	}
	.kopf h2 {
		margin: 0;
	}
</style>
