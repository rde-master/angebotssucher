<script lang="ts">
	let { ampel, label }: { ampel: 'ok' | 'warnung' | 'fehler' | 'unbekannt'; label?: string } =
		$props();
	const text = { ok: 'OK', warnung: 'Warnung', fehler: 'Fehler', unbekannt: 'nicht geprüft' };
	const farbe = {
		ok: 'var(--success)',
		warnung: 'var(--warning)',
		fehler: 'var(--danger)',
		unbekannt: 'var(--text-faint)'
	};
</script>

<span class="ampel" title={text[ampel]}>
	<span class="dot" style="background: {farbe[ampel]}"></span>
	{#if label}{label}{/if}<span class="visually-hidden">: {text[ampel]}</span>
</span>

<style>
	.ampel {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
</style>
