<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Konto – Einstellungen</title></svelte:head>

<div class="stack">
	<section class="card">
		<h2>Passwort ändern</h2>
		<form method="POST" action="?/passwort" use:enhance class="stack" style="max-width: 420px">
			{#if form?.passwortFehler}<div class="alert alert-danger">{form.passwortFehler}</div>{/if}
			{#if form?.passwortOk}<div class="alert alert-success">
					Passwort geändert. Andere Sitzungen wurden abgemeldet.
				</div>{/if}
			<div class="field">
				<label for="alt">Bisheriges Passwort</label>
				<input id="alt" name="alt" type="password" autocomplete="current-password" required />
			</div>
			<div class="field">
				<label for="neu">Neues Passwort <span class="hint">mindestens 10 Zeichen</span></label>
				<input
					id="neu"
					name="neu"
					type="password"
					autocomplete="new-password"
					minlength="10"
					required
				/>
			</div>
			<div class="field">
				<label for="neu2">Neues Passwort wiederholen</label>
				<input
					id="neu2"
					name="neu2"
					type="password"
					autocomplete="new-password"
					minlength="10"
					required
				/>
			</div>
			<div class="form-actions"><button class="btn btn-primary">Passwort ändern</button></div>
		</form>
	</section>

	<section class="card">
		<h2>Sperre nach Fehlversuchen</h2>
		<form method="POST" action="?/sperre" use:enhance class="stack" style="max-width: 420px">
			{#if form?.sperreOk}<div class="alert alert-success">Gespeichert.</div>{/if}
			<div class="field-row">
				<div class="field">
					<label for="maxVersuche">Fehlversuche bis zur Sperre</label>
					<input
						id="maxVersuche"
						name="maxVersuche"
						type="number"
						min="1"
						max="100"
						value={data.maxVersuche}
					/>
				</div>
				<div class="field">
					<label for="sperrMinuten">Sperrdauer (Minuten)</label>
					<input
						id="sperrMinuten"
						name="sperrMinuten"
						type="number"
						min="1"
						max="1440"
						value={data.sperrMinuten}
					/>
				</div>
			</div>
			<div class="form-actions"><button class="btn btn-primary">Speichern</button></div>
		</form>
	</section>
</div>
