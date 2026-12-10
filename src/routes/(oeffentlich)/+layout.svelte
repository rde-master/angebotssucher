<script lang="ts">
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class="auth-wrap">
	<div class="auth-card card">
		<div class="brand">
			<img src="/icon.svg" alt="" width="40" height="40" />
			<span>Angebotssucher</span>
		</div>
		{@render children()}
	</div>
	<p class="faint small">Version {__APP_VERSION__}</p>
</div>

<style>
	.auth-wrap {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: 1rem;
		gap: 1rem;
	}
	.auth-card {
		width: min(400px, 100%);
		padding: 1.5rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-weight: 700;
		font-size: 1.25rem;
		margin-bottom: 1.2rem;
	}
</style>
