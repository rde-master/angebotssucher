<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import Ampel from '#lib/components/Ampel.svelte';
	import ThemeSwitch from '#lib/components/ThemeSwitch.svelte';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	let theme = $derived(data.theme);
	let menuOffen = $state(false);

	let navigation = $derived([
		{ href: '/', label: 'Start', zahl: 0 },
		{ href: '/projekte', label: 'Projekte', zahl: 0 },
		{ href: '/eingang', label: 'Eingang', zahl: data.anzahl.eingang },
		{ href: '/firmen', label: 'Firmen', zahl: 0 },
		{ href: '/vorlagen', label: 'Vorlagen', zahl: 0 },
		{ href: '/entwuerfe', label: 'Entwürfe', zahl: data.anzahl.entwuerfe },
		{ href: '/einstellungen', label: 'Einstellungen', zahl: 0 }
	]);

	let suchfeld: HTMLInputElement | undefined = $state();

	/** Globales Tastenkürzel: „/“ oder Strg/Cmd+K fokussiert die Suche. */
	function tastenkuerzel(e: KeyboardEvent) {
		const ziel = e.target as HTMLElement | null;
		const imFeld =
			ziel?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(ziel?.tagName ?? '');
		const strgK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k';
		if (strgK || (e.key === '/' && !imFeld && !e.ctrlKey && !e.metaKey && !e.altKey)) {
			e.preventDefault();
			menuOffen = true;
			suchfeld?.focus();
			suchfeld?.select();
		}
	}

	function aktiv(href: string) {
		return href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	}

	$effect(() => {
		void page.url.pathname;
		menuOffen = false;
	});
</script>

<svelte:window onkeydown={tastenkuerzel} />

<a class="skip" href="#inhalt">Zum Inhalt springen</a>

<div class="shell">
	<header class="topbar">
		<button
			class="menu-btn btn btn-ghost"
			aria-expanded={menuOffen}
			aria-controls="sidebar"
			onclick={() => (menuOffen = !menuOffen)}
		>
			☰ <span class="visually-hidden">Menü</span>
		</button>
		<a class="brand" href="/">
			<img src="/icon.svg" alt="" width="26" height="26" /> Angebotssucher
		</a>
	</header>

	<nav id="sidebar" class="sidebar" class:offen={menuOffen} aria-label="Hauptnavigation">
		<a class="brand brand-side" href="/">
			<img src="/icon.svg" alt="" width="28" height="28" /> Angebotssucher
		</a>
		<form class="suche" role="search" method="GET" action="/suche">
			<label class="visually-hidden" for="globale-suche">Suche</label>
			<input
				id="globale-suche"
				bind:this={suchfeld}
				type="search"
				name="q"
				placeholder="Suchen …"
				value={page.url.pathname === '/suche' ? (page.url.searchParams.get('q') ?? '') : ''}
				aria-keyshortcuts="/ Control+K Meta+K"
				autocomplete="off"
			/>
			<kbd aria-hidden="true">/</kbd>
		</form>
		<ul>
			{#each navigation as item (item.href)}
				<li>
					<a href={item.href} aria-current={aktiv(item.href) ? 'page' : undefined}>
						{item.label}{#if item.zahl}<span class="badge">{item.zahl}</span>{/if}
					</a>
				</li>
			{/each}
		</ul>
		<div class="side-bottom">
			<ThemeSwitch bind:theme />
			<form method="POST" action="/abmelden">
				<button class="link-btn small" type="submit">
					Abmelden ({data.benutzer.benutzername})
				</button>
			</form>
		</div>
	</nav>

	<div class="main-col">
		{#if data.neueVersion}
			<div class="update alert alert-success" role="status">
				<span>Neu in Version {data.neueVersion}: <a href="/neu">Was ist neu?</a></span>
				<form method="POST" action="/neu?/gesehen" use:enhance>
					<button class="btn btn-sm btn-ghost" type="submit" aria-label="Hinweis schließen">
						✕
					</button>
				</form>
			</div>
		{/if}
		{#if data.imapStoerung}
			<div class="update alert alert-danger" role="alert">
				<span>
					<strong>Der Abruf des Postfachs schlägt seit {data.imapStoerung.seit} fehl:</strong>
					{data.imapStoerung.meldung}
					– <a href="/einstellungen/postfach">Einstellungen prüfen</a> ·
					<a href="/protokoll?bereich=imap">Fehlerprotokoll</a>
				</span>
			</div>
		{/if}
		{#if data.wenigSpeicher}
			<div class="update alert alert-warning" role="alert">
				<span>
					<strong>Weniger als 10 % Speicherplatz frei.</strong>
					<a href="/einstellungen/sicherung">Speicherplatz ansehen</a>
				</span>
			</div>
		{/if}
		<main id="inhalt">
			{@render children()}
		</main>
		<footer class="footer">
			<span>Angebotssucher {__APP_VERSION__}</span>
			<a href="/neu">Was ist neu</a>
			<a href="/bibliotheken">Verwendete Bibliotheken</a>
			<a href="/protokoll">Fehlerprotokoll</a>
			<a href="/einstellungen/postfach" class="dienste" title="Verbindungsstatus">
				<Ampel ampel={data.dienste.imap} label="IMAP" />
				<Ampel ampel={data.dienste.smtp} label="SMTP" />
			</a>
			{#if data.dienste.pushover}
				<a href="/einstellungen/benachrichtigungen" class="dienste" title="Pushover-Status">
					<Ampel ampel={data.dienste.pushover} label="Pushover" />
				</a>
			{/if}
		</footer>
	</div>
</div>

<style>
	.skip {
		position: absolute;
		left: -999px;
	}
	.skip:focus {
		left: 1rem;
		top: 1rem;
		z-index: 100;
		background: var(--bg-elev);
		padding: 0.5rem;
	}
	.shell {
		display: grid;
		grid-template-columns: var(--sidebar) 1fr;
		min-height: 100dvh;
	}
	.topbar {
		display: none;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-weight: 700;
		color: var(--text);
	}
	.brand:hover {
		text-decoration: none;
	}
	.sidebar {
		position: sticky;
		top: 0;
		height: 100dvh;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding: 1rem 0.75rem;
		background: var(--bg-elev);
		border-right: 1px solid var(--border);
		overflow-y: auto;
	}
	.suche {
		position: relative;
	}
	.suche input {
		width: 100%;
		padding-right: 2rem;
	}
	.suche kbd {
		position: absolute;
		right: 0.5rem;
		top: 50%;
		translate: 0 -50%;
		font-size: 0.75rem;
		color: var(--text-muted);
		border: 1px solid var(--border);
		border-radius: 4px;
		padding: 0 0.35rem;
		pointer-events: none;
	}
	.suche input:focus + kbd {
		display: none;
	}
	.brand-side {
		padding: 0.2rem 0.5rem 0.6rem;
	}
	.sidebar ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.sidebar li a {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 0.45rem 0.7rem;
		border-radius: var(--radius-sm);
		color: var(--text);
	}
	.sidebar li a:hover {
		background: var(--bg-hover);
		text-decoration: none;
	}
	.sidebar li a[aria-current='page'] {
		background: var(--primary-soft);
		color: var(--primary);
		font-weight: 600;
	}
	.side-bottom {
		margin-top: auto;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		padding: 0 0.5rem;
		align-items: flex-start;
	}
	.main-col {
		min-width: 0;
		display: flex;
		flex-direction: column;
	}
	main {
		flex: 1;
		padding: 1.5rem 2rem;
		width: 100%;
		max-width: 1400px;
	}
	.update {
		margin: 1rem 2rem 0;
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.dienste {
		display: inline-flex;
		gap: 0.75rem;
		color: inherit;
	}
	.footer {
		display: flex;
		gap: 1rem;
		flex-wrap: wrap;
		padding: 1rem 2rem;
		font-size: 0.82rem;
		color: var(--text-muted);
		border-top: 1px solid var(--border);
	}
	@media (max-width: 900px) {
		.shell {
			grid-template-columns: 1fr;
		}
		.topbar {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			position: sticky;
			top: 0;
			z-index: 20;
			padding: 0.5rem 0.75rem;
			padding-top: max(0.5rem, env(safe-area-inset-top));
			background: var(--bg-elev);
			border-bottom: 1px solid var(--border);
		}
		.sidebar {
			display: none;
			position: fixed;
			inset: 0 auto 0 0;
			width: min(280px, 85vw);
			z-index: 30;
			box-shadow: var(--shadow-lg);
		}
		.sidebar.offen {
			display: flex;
		}
		main {
			padding: 1rem;
		}
		.update {
			margin: 0.75rem 1rem 0;
		}
		.footer {
			padding: 1rem;
		}
	}
</style>
