<script lang="ts">
	import { invalidateAll } from '$app/navigation';

	let { projektId, gruppe }: { projektId: number; gruppe: string } = $props();
	let stand = $state({ gesamt: 0, gesendet: 0, fehler: 0, offen: 1 });
	let geschlossen = $state(false);

	$effect(() => {
		let aktiv = true;
		const abrufen = async () => {
			const res = await fetch(`/projekte/${projektId}/versand/fortschritt?gruppe=${gruppe}`);
			if (!aktiv || !res.ok) return;
			const neu = (await res.json()) as typeof stand;
			const fertig = neu.offen === 0;
			if (neu.gesendet !== stand.gesendet || fertig) void invalidateAll();
			stand = neu;
			if (!fertig) setTimeout(() => void abrufen(), 1500);
		};
		void abrufen();
		return () => {
			aktiv = false;
		};
	});
</script>

{#if !geschlossen && stand.gesamt > 0}
	<div
		class="alert"
		class:alert-success={stand.offen === 0 && stand.fehler === 0}
		class:alert-danger={stand.fehler > 0}
		role="status"
		aria-live="polite"
	>
		<div class="row-between">
			<strong>
				{#if stand.offen > 0}Versand läuft: {stand.gesendet} von {stand.gesamt} gesendet …
				{:else}{stand.gesendet} von {stand.gesamt} Mail(s) gesendet{stand.fehler
						? `, ${stand.fehler} fehlgeschlagen`
						: ''}.{/if}
			</strong>
			{#if stand.offen === 0}<button
					class="btn btn-ghost btn-sm"
					onclick={() => (geschlossen = true)}
					aria-label="Schließen"
				>
					✕
				</button>{/if}
		</div>
		<div class="balken">
			<div
				style="width: {stand.gesamt ? ((stand.gesendet + stand.fehler) / stand.gesamt) * 100 : 0}%"
			></div>
		</div>
	</div>
{/if}

<style>
	.balken {
		height: 6px;
		border-radius: 3px;
		background: var(--bg-sunken);
		margin-top: 0.4rem;
		overflow: hidden;
	}
	.balken div {
		height: 100%;
		background: var(--primary);
		transition: width 0.3s;
	}
</style>
