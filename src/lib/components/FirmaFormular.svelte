<script lang="ts">
	import SterneEingabe from './SterneEingabe.svelte';

	type Werte = {
		name?: string;
		anschrift?: string | null;
		website?: string | null;
		telefon?: string | null;
		domains?: string;
		bewertung?: number | null;
		favorit?: boolean;
		gewerkIds?: number[];
	};
	let {
		werte = {},
		gewerke,
		fehler = {}
	}: {
		werte?: Werte;
		gewerke: { id: number; name: string }[];
		fehler?: Record<string, string>;
	} = $props();

	let bewertung = $derived<number | null>(werte.bewertung ?? null);
</script>

<div class="stack">
	<div class="field">
		<label for="name">Firmenname</label>
		<input id="name" name="name" required value={werte.name ?? ''} aria-invalid={!!fehler.name} />
		{#if fehler.name}<span class="hint" style="color: var(--danger)">{fehler.name}</span>{/if}
	</div>

	<fieldset>
		<legend>Gewerke</legend>
		<div class="gewerke">
			{#each gewerke as g (g.id)}
				<label class="check">
					<input
						type="checkbox"
						name="gewerkIds[]"
						value={g.id}
						checked={werte.gewerkIds?.includes(g.id)}
					/>
					{g.name}
				</label>
			{/each}
		</div>
		<p class="small muted" style="margin: 0.5rem 0 0">
			Gewerke pflegst du unter <a href="/einstellungen/gewerke">Einstellungen → Gewerke</a>.
		</p>
	</fieldset>

	<div class="field-row">
		<div class="field">
			<label for="telefon">Telefon</label>
			<input id="telefon" name="telefon" type="tel" value={werte.telefon ?? ''} />
		</div>
		<div class="field">
			<label for="website">Website</label>
			<input
				id="website"
				name="website"
				placeholder="www.beispiel.de"
				value={werte.website ?? ''}
			/>
		</div>
	</div>

	<div class="field">
		<label for="anschrift">Anschrift</label>
		<textarea id="anschrift" name="anschrift" rows="3">{werte.anschrift ?? ''}</textarea>
	</div>

	<div class="field">
		<label for="domains">
			Mail-Domain(s) <span class="hint">
				für die Zuordnung eingehender Mails, mehrere mit Komma trennen. Freemail-Anbieter
				(gmail.com, web.de …) sind nicht erlaubt.
			</span>
		</label>
		<input
			id="domains"
			name="domains"
			placeholder="beispiel-dach.de"
			value={werte.domains ?? ''}
			aria-invalid={!!fehler.domains}
		/>
		{#if fehler.domains}<span class="hint" style="color: var(--danger)">{fehler.domains}</span>{/if}
	</div>

	<div class="row" style="gap: 2rem">
		<div class="field">
			<span style="font-weight: 500">Bewertung</span>
			<SterneEingabe name="bewertung" bind:wert={bewertung} />
		</div>
		<label class="check">
			<input type="checkbox" name="favorit" checked={werte.favorit ?? false} /> Favorit
		</label>
	</div>
</div>

<style>
	.gewerke {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
		gap: 0.35rem 1rem;
	}
</style>
