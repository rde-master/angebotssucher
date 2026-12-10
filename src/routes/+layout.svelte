<script lang="ts">
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Angebotssucher</title>
</svelte:head>

{@render children()}

<footer>Angebotssucher {__APP_VERSION__}</footer>

<style>
	:global(body) {
		margin: 0;
		font-family: system-ui, sans-serif;
		background: light-dark(#f8fafc, #0f172a);
		color: light-dark(#0f172a, #e2e8f0);
	}
	footer {
		padding: 1rem;
		font-size: 0.85rem;
		opacity: 0.7;
	}
</style>
