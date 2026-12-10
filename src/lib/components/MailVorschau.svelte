<script lang="ts">
	let {
		betreff = null,
		html,
		hoehe = 360
	}: { betreff?: string | null; html: string; hoehe?: number } = $props();

	let dunkel = $state(false);
	$effect(() => {
		const t = document.documentElement.dataset.theme;
		dunkel = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
	});

	let srcdoc = $derived(`<!doctype html><html><head><meta charset="utf-8"><base target="_blank">
<style>body{font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;margin:12px;
color:${dunkel ? '#e6edf3' : '#1f2937'};background:${dunkel ? '#161b22' : '#ffffff'};overflow-wrap:anywhere}
a{color:${dunkel ? '#7aa3f5' : '#1d4ed8'}}img{max-width:100%;height:auto}blockquote{border-left:3px solid #9ca3af;margin:0;padding-left:10px;color:#6b7280}
table{max-width:100%}</style></head><body>${html}</body></html>`);
</script>

<div class="vorschau">
	{#if betreff !== null}<div class="betreff">
			<span class="muted small">Betreff:</span> <strong>{betreff}</strong>
		</div>{/if}
	<iframe
		title="Mailvorschau"
		sandbox="allow-popups allow-popups-to-escape-sandbox"
		{srcdoc}
		style="height: {hoehe}px"
	></iframe>
</div>

<style>
	.vorschau {
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		overflow: hidden;
	}
	.betreff {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--border);
		background: var(--bg-sunken);
	}
	iframe {
		display: block;
		width: 100%;
		border: 0;
		resize: vertical;
	}
</style>
