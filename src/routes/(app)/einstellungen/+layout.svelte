<script lang="ts">
	import { page } from '$app/state';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const bereiche = [
		{ href: '/einstellungen/postfach', label: 'Postfach' },
		{ href: '/einstellungen/absender', label: 'Absender & Signatur' },
		{ href: '/einstellungen/textbausteine', label: 'Textbausteine' },
		{ href: '/einstellungen/gewerke', label: 'Gewerke' },
		{ href: '/einstellungen/status', label: 'Status' },
		{ href: '/einstellungen/angebote', label: 'Angebote & Erinnerungen' },
		{ href: '/einstellungen/benachrichtigungen', label: 'Benachrichtigungen' },
		{ href: '/einstellungen/kalender', label: 'Kalender-Abo' },
		{ href: '/einstellungen/api', label: 'API & MCP' },
		{ href: '/einstellungen/widget', label: 'iPhone-Widget' },
		{ href: '/einstellungen/sicherung', label: 'Speicher & Sicherung' },
		{ href: '/einstellungen/konto', label: 'Konto & Anmeldung' }
	];
</script>

<div class="page-header"><h1>Einstellungen</h1></div>

<div class="settings">
	<nav aria-label="Einstellungsbereiche">
		<ul>
			{#each bereiche as b (b.href)}
				<li>
					<a href={b.href} aria-current={page.url.pathname.startsWith(b.href) ? 'page' : undefined}>
						{b.label}
					</a>
				</li>
			{/each}
		</ul>
	</nav>
	<div class="inhalt">{@render children()}</div>
</div>

<style>
	.settings {
		display: grid;
		grid-template-columns: 220px 1fr;
		gap: 1.5rem;
		align-items: start;
	}
	nav ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		position: sticky;
		top: 1rem;
	}
	nav a {
		display: block;
		padding: 0.4rem 0.7rem;
		border-radius: var(--radius-sm);
		color: var(--text);
	}
	nav a:hover {
		background: var(--bg-hover);
		text-decoration: none;
	}
	nav a[aria-current='page'] {
		background: var(--primary-soft);
		color: var(--primary);
		font-weight: 600;
	}
	.inhalt {
		min-width: 0;
	}
	@media (max-width: 800px) {
		.settings {
			grid-template-columns: minmax(0, 1fr);
		}
		nav ul {
			flex-direction: row;
			flex-wrap: wrap;
			position: static;
		}
		nav a {
			white-space: nowrap;
		}
	}
</style>
