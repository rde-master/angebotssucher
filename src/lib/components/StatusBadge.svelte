<script lang="ts">
	let { name, farbe }: { name: string; farbe: string } = $props();
</script>

<span class="status" style="--farbe: {farbe}">
	<span class="dot" style="background: {farbe}"></span>{name}
</span>

<style>
	.status {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.05rem 0.55rem;
		border-radius: 999px;
		font-size: 0.8rem;
		font-weight: 600;
		white-space: nowrap;
		background: color-mix(in srgb, var(--farbe) 14%, transparent);
		color: color-mix(in srgb, var(--farbe) 75%, var(--text));
		border: 1px solid color-mix(in srgb, var(--farbe) 35%, transparent);
	}
</style>
