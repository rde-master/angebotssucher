<script lang="ts">
	/** Auswahl „Firma im Projekt“ für eine Mail aus dem Eingang. */
	import { enhance } from '$app/forms';

	type Ziel = {
		id: number;
		firmaId: number;
		firmaName: string;
		projektId: number;
		projektTitel: string;
	};
	let {
		ziele,
		vorschlag = null,
		firmaId = null,
		absender,
		aktion = '?/zuordnen',
		mailId = null,
		id = 'zuordnen'
	}: {
		ziele: Ziel[];
		vorschlag?: number | null;
		firmaId?: number | null;
		absender: string;
		aktion?: string;
		mailId?: number | null;
		id?: string;
	} = $props();

	let gruppen = $derived(
		Object.values(
			ziele.reduce<Record<number, { titel: string; ziele: Ziel[] }>>((acc, z) => {
				(acc[z.projektId] ??= { titel: z.projektTitel, ziele: [] }).ziele.push(z);
				return acc;
			}, {})
		)
	);
	let start = $derived(
		vorschlag ?? (firmaId ? ziele.filter((z) => z.firmaId === firmaId) : []).at(0)?.id ?? ''
	);
</script>

<form method="POST" action={aktion} use:enhance class="zuordnen">
	{#if mailId}<input type="hidden" name="mailId" value={mailId} />{/if}
	<label class="visually-hidden" for="{id}-ziel">Firma im Projekt</label>
	<select id="{id}-ziel" name="projektFirmaId" required value={start}>
		<option value="" disabled>Firma im Projekt wählen …</option>
		{#each gruppen as g (g.titel)}
			<optgroup label={g.titel}>
				{#each g.ziele as z (z.id)}<option value={z.id}>{z.firmaName}</option>{/each}
			</optgroup>
		{/each}
	</select>
	<label class="check small">
		<input type="checkbox" name="kontakt" />
		{absender} als Kontakt der Firma speichern
	</label>
	<button class="btn btn-primary btn-sm">Zuordnen</button>
</form>

<style>
	.zuordnen {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 0.75rem;
		align-items: center;
	}
	select {
		max-width: 22rem;
	}
</style>
