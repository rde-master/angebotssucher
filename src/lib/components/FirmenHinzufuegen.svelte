<script lang="ts">
	import { enhance } from '$app/forms';
	import Modal from './Modal.svelte';

	type FirmaT = {
		id: number;
		name: string;
		favorit: boolean;
		bewertung: number | null;
		gewerke: { id: number; name: string }[];
		hatEmail: boolean;
	};
	let {
		offen = $bindable(false),
		firmen,
		gewerke,
		bereitsIm,
		projektId,
		vorauswahl = null
	}: {
		offen?: boolean;
		firmen: FirmaT[];
		gewerke: { id: number; name: string }[];
		bereitsIm: { firmaId: number; gewerkId: number | null }[];
		projektId: number;
		vorauswahl?: number | null;
	} = $props();

	let filterGewerk = $state<number>(0);
	let suche = $state('');
	let auswahl = $state<number[]>([]);
	let gewerkJeFirma = $state<Record<number, number>>({});

	$effect(() => {
		if (offen && vorauswahl && !auswahl.includes(vorauswahl)) auswahl = [...auswahl, vorauswahl];
	});

	let liste = $derived(
		firmen.filter(
			(f) =>
				(!filterGewerk || f.gewerke.some((g) => g.id === filterGewerk)) &&
				f.name.toLowerCase().includes(suche.trim().toLowerCase())
		)
	);

	function standardGewerk(f: FirmaT): number {
		if (gewerkJeFirma[f.id] !== undefined) return gewerkJeFirma[f.id];
		if (filterGewerk) return filterGewerk;
		return f.gewerke.length === 1 ? f.gewerke[0].id : 0;
	}

	function schonDrin(f: FirmaT) {
		const g = standardGewerk(f) || null;
		return bereitsIm.some((b) => b.firmaId === f.id && b.gewerkId === g);
	}
</script>

<Modal bind:offen titel="Firmen hinzufügen" breit>
	<form
		method="POST"
		action="?/firmenHinzufuegen"
		class="stack"
		use:enhance={() =>
			async ({ result, update }) => {
				await update();
				if (result.type === 'success') {
					offen = false;
					auswahl = [];
				}
			}}
	>
		<div class="row">
			<select bind:value={filterGewerk} aria-label="Nach Gewerk filtern" style="max-width: 240px">
				<option value={0}>Alle Gewerke</option>
				{#each gewerke as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
			</select>
			<input
				type="search"
				placeholder="Firma suchen …"
				aria-label="Firma suchen"
				bind:value={suche}
				style="max-width: 260px"
			/>
			<span class="spacer"></span>
			<a
				class="btn btn-sm"
				href="/firmen/neu?projekt={projektId}{filterGewerk ? `&gewerk=${filterGewerk}` : ''}"
			>
				+ Neue Firma
			</a>
		</div>
		<div class="table-wrap liste">
			<table>
				<thead><tr><th></th><th>Firma</th><th>Anfragen für Gewerk</th></tr></thead>
				<tbody>
					{#each liste as f (f.id)}
						<tr>
							<td>
								<input
									type="checkbox"
									name="firma[]"
									value={f.id}
									aria-label="{f.name} auswählen"
									bind:group={auswahl}
									disabled={schonDrin(f)}
								/>
							</td>
							<td>
								<strong>{f.name}</strong>
								{#if f.favorit}<span class="stars">♥</span>{/if}
								{#if f.bewertung}<span class="stars small">{'★'.repeat(f.bewertung)}</span>{/if}
								{#if !f.hatEmail}<div class="small" style="color: var(--warning)">
										keine E-Mail-Adresse
									</div>{/if}
								{#if schonDrin(f)}<div class="small muted">bereits im Projekt</div>{/if}
							</td>
							<td>
								<select
									name="gewerk_{f.id}"
									aria-label="Gewerk für {f.name}"
									value={standardGewerk(f)}
									onchange={(e) => (gewerkJeFirma[f.id] = Number(e.currentTarget.value))}
								>
									<option value={0}>ohne Gewerk</option>
									{#each f.gewerke as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
									{#if filterGewerk && !f.gewerke.some((g) => g.id === filterGewerk)}
										<option value={filterGewerk}>
											{gewerke.find((g) => g.id === filterGewerk)?.name}
										</option>
									{/if}
								</select>
							</td>
						</tr>
					{:else}
						<tr><td colspan="3" class="empty">Keine passenden Firmen.</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="small muted" style="margin: 0">
			Soll eine Firma für zwei Gewerke anbieten, füge sie zweimal mit je einem Gewerk hinzu.
		</p>
		<div class="form-actions">
			<button class="btn btn-primary" disabled={auswahl.length === 0}>
				{auswahl.length || ''} Firma/Firmen hinzufügen
			</button>
			<button type="button" class="btn" onclick={() => (offen = false)}>Abbrechen</button>
		</div>
	</form>
</Modal>

<style>
	.liste {
		max-height: 55vh;
		overflow-y: auto;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
	}
	td select {
		min-width: 160px;
	}
</style>
