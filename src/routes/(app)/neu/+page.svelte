<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Was ist neu – Angebotssucher</title></svelte:head>

<div class="page-header">
	<div>
		<h1>Was ist neu</h1>
		<p class="sub">Installierte Version: {__APP_VERSION__}</p>
	</div>
	<a class="btn" href="/bibliotheken">Verwendete Bibliotheken</a>
</div>

<article class="card prose">
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- serverseitig bereinigt -->
	{@html data.html}
</article>
