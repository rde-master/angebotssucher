<script lang="ts">
	import { enhance } from '$app/forms';
	import KopierBlock from '#lib/components/KopierBlock.svelte';
	import { datumZeit, relativ } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const neu = $derived(form && 'neu' in form ? form.neu : null);
	const mcpUrl = $derived(`${data.basis}/mcp`);
	const typLabel = (t: string) => data.typen.find((x) => x.typ === t)?.label ?? t;
	const aktiv = $derived(data.tokens.filter((t) => !t.widerrufenAm));
	const widerrufen = $derived(data.tokens.filter((t) => t.widerrufenAm));

	function desktopKonfig(token: string) {
		const args = ['-y', 'mcp-remote', mcpUrl, '--header', 'Authorization:${AUTH_HEADER}'];
		if (mcpUrl.startsWith('http:')) args.push('--allow-http');
		return JSON.stringify(
			{
				mcpServers: {
					angebotssucher: { command: 'npx', args, env: { AUTH_HEADER: `Bearer ${token}` } }
				}
			},
			null,
			2
		);
	}
	const codeBefehl = (token: string) =>
		`claude mcp add --transport http angebotssucher ${mcpUrl} --header "Authorization: Bearer ${token}"`;
	const curl = (token: string) =>
		`curl -H "Authorization: Bearer ${token}" ${data.basis}/api/v1/projekte`;

	const tags = $derived([...new Set(data.routen.map((r) => r.tag))]);
</script>

<svelte:head><title>API & MCP – Einstellungen</title></svelte:head>

<div class="stack">
	<section class="card stack" aria-labelledby="tokens-titel">
		<h2 id="tokens-titel">Zugangs-Tokens</h2>
		<p class="small muted" style="margin: 0">
			Tokens erlauben anderen Programmen den Zugriff: <strong>REST-API</strong> für eigene Skripte,
			<strong>MCP</strong> für KI-Assistenten wie Claude Desktop, <strong>Widget</strong> nur für das
			iPhone-Widget. Gespeichert wird nur ein Hash – der Token ist nur direkt nach dem Erstellen sichtbar.
			Mails senden, Status oder Angebote ändern und Löschen ist über keinen Token möglich.
		</p>

		{#if form && 'fehler' in form}<div class="alert alert-danger" role="alert">
				{form.fehler}
			</div>{/if}
		{#if form && 'widerrufen' in form}
			<div class="alert alert-success" role="status">Token widerrufen.</div>
		{/if}

		{#if neu}
			<div class="alert alert-success stack-sm" role="status">
				<strong>
					Token „{neu.name}“ erstellt – jetzt kopieren, er wird nicht wieder angezeigt.
				</strong>
				<KopierBlock label="Token" text={neu.token} />
				{#if neu.typ === 'mcp'}
					<p style="margin: 0">
						Für <strong>Claude Desktop</strong> (Mac): Einstellungen → Entwickler → Konfiguration
						bearbeiten und den Block in <code>claude_desktop_config.json</code> einfügen (bestehende
						Einträge unter <code>mcpServers</code> behalten), dann Claude Desktop neu starten. Benötigt
						Node.js auf dem Mac.
					</p>
					<KopierBlock label="claude_desktop_config.json" text={desktopKonfig(neu.token)} />
					<p style="margin: 0">Für <strong>Claude Code</strong> im Terminal:</p>
					<KopierBlock label="Befehl für Claude Code" text={codeBefehl(neu.token)} />
				{:else if neu.typ === 'api'}
					<KopierBlock label="Beispiel" text={curl(neu.token)} />
				{:else}
					<p style="margin: 0">
						Das fertige Skript mit eingesetztem Token gibt es unter
						<a href="/einstellungen/widget">iPhone-Widget</a>.
					</p>
				{/if}
			</div>
		{/if}

		<form method="POST" action="?/erzeugen" class="zeile" use:enhance>
			<div class="field">
				<label for="token-name">Name</label>
				<input
					id="token-name"
					name="name"
					required
					maxlength="80"
					placeholder="z. B. Claude auf dem Mac"
				/>
			</div>
			<div class="field">
				<label for="token-typ">Typ</label>
				<select id="token-typ" name="typ">
					{#each data.typen as t (t.typ)}<option value={t.typ}>{t.label}</option>{/each}
				</select>
			</div>
			<button class="btn btn-primary">Token erstellen</button>
		</form>

		{#if aktiv.length === 0}
			<p class="muted">Noch keine Tokens.</p>
		{:else}
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							<th scope="col">Name</th>
							<th scope="col">Typ</th>
							<th scope="col">Erstellt</th>
							<th scope="col">Zuletzt genutzt</th>
							<th scope="col"><span class="visually-hidden">Aktion</span></th>
						</tr>
					</thead>
					<tbody>
						{#each aktiv as t (t.id)}
							<tr>
								<td>{t.name} <span class="small faint">…{t.hinweis}</span></td>
								<td>{typLabel(t.typ)}</td>
								<td>{datumZeit(t.erstelltAm)}</td>
								<td>{t.zuletztGenutztAm ? relativ(t.zuletztGenutztAm) : 'nie'}</td>
								<td>
									<form method="POST" action="?/widerrufen" use:enhance>
										<input type="hidden" name="id" value={t.id} />
										<button
											class="btn btn-sm btn-danger"
											aria-label="Token {t.name} widerrufen"
											onclick={(e) => {
												if (
													!confirm(
														`Token „${t.name}“ widerrufen? Programme, die ihn nutzen, verlieren den Zugriff.`
													)
												)
													e.preventDefault();
											}}
										>
											Widerrufen
										</button>
									</form>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
		{#if widerrufen.length}
			<details>
				<summary class="small muted">Widerrufene Tokens ({widerrufen.length})</summary>
				<ul class="small muted">
					{#each widerrufen as t (t.id)}
						<li>{t.name} ({typLabel(t.typ)}) – widerrufen am {datumZeit(t.widerrufenAm)}</li>
					{/each}
				</ul>
			</details>
		{/if}
	</section>

	<section class="card stack" aria-labelledby="mcp-titel">
		<h2 id="mcp-titel">MCP-Server</h2>
		<p style="margin: 0">
			Adresse: <code>{mcpUrl}</code> (Streamable HTTP, Token-Typ MCP). Erlaubt sind Firmen, Kontakte und
			Vorlagen anlegen, ändern und suchen; Projekte, Status, Angebote, Mailverlauf, Notizen, Termine und
			Erinnerungen lassen sich lesen. Änderungen erscheinen in der Timeline als „über KI“.
		</p>
		<p class="small muted" style="margin: 0">
			Die App ist nur intern erreichbar, daher wird sie in Claude Desktop lokal über
			<code>mcp-remote</code> eingebunden – nicht als Connector über claude.ai. Den fertigen Konfigurationsblock
			zeigt die App nach dem Erstellen eines MCP-Tokens.
		</p>
	</section>

	<section class="card stack" aria-labelledby="api-titel">
		<div class="row-between">
			<h2 id="api-titel">REST-API</h2>
			<a href="/api/v1/openapi.json" target="_blank" rel="noreferrer">OpenAPI (JSON)</a>
		</div>
		<p class="small muted" style="margin: 0">
			Basis: <code>{data.basis}/api/v1</code>, Header
			<code>Authorization: Bearer &lt;Token&gt;</code>. Antworten und Eingaben als JSON; Fehler als
			<code>{'{ "fehler": "…" }'}</code>.
		</p>
		{#each tags as tag (tag)}
			<h3>{tag}</h3>
			<ul class="routen">
				{#each data.routen.filter((r) => r.tag === tag) as r (r.methode + r.pfad)}
					<li>
						<code>
							<span class="methode m-{r.methode.toLowerCase()}">{r.methode}</span>
							{r.pfad}
						</code>
						– {r.zusammenfassung}
						{#if r.parameter.length}<div class="small muted">
								Parameter: {r.parameter.join(', ')}
							</div>{/if}
						{#if r.body.length}<div class="small muted">Felder: {r.body.join(', ')}</div>{/if}
						{#if r.beschreibung}<div class="small muted">{r.beschreibung}</div>{/if}
					</li>
				{/each}
			</ul>
		{/each}
	</section>
</div>

<style>
	.zeile {
		display: flex;
		gap: 0.75rem;
		align-items: flex-end;
		flex-wrap: wrap;
	}
	.zeile .field {
		margin: 0;
	}
	h3 {
		font-size: 0.95rem;
		margin: 0.5rem 0 0;
	}
	.routen {
		margin: 0;
		padding-left: 1.1rem;
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}
	.methode {
		font-weight: 700;
		display: inline-block;
		min-width: 3.6em;
	}
	.m-get {
		color: var(--success);
	}
	.m-post {
		color: var(--primary);
	}
	.m-patch {
		color: var(--warning);
	}
</style>
