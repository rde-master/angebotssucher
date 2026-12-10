<script lang="ts">
	/**
	 * PDF-Vorschau mit pdf.js: lädt die Datei aus der App und rendert die Seiten in Canvas-Elemente
	 * (kein Browser-Plugin nötig, keine Skripte aus dem PDF).
	 */
	import { onMount } from 'svelte';

	let { url, titel = 'PDF-Vorschau' }: { url: string; titel?: string } = $props();

	const SEITEN_START = 3;
	let seiten = $state(0);
	let gezeigt = $state(0);
	let fehler = $state<string | null>(null);
	let laedt = $state(true);
	let dokument: import('pdfjs-dist').PDFDocumentProxy | null = null;
	let ladeAuftrag: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;

	/** Zeichnet Seite `n` in das Canvas (Svelte-Action, damit Svelte das DOM verwaltet). */
	function seiteZeichnen(canvas: HTMLCanvasElement, n: number) {
		void (async () => {
			if (!dokument) return;
			const breite = Math.max(300, canvas.parentElement?.clientWidth ?? 600);
			const seite = await dokument.getPage(n);
			const basis = seite.getViewport({ scale: 1 });
			const skala = (breite / basis.width) * (window.devicePixelRatio || 1);
			const viewport = seite.getViewport({ scale: skala });
			canvas.width = Math.floor(viewport.width);
			canvas.height = Math.floor(viewport.height);
			await seite.render({ canvas, viewport }).promise;
		})();
	}

	let nummern = $derived(Array.from({ length: gezeigt }, (_, i) => i + 1));

	onMount(() => {
		let abgebrochen = false;
		void (async () => {
			try {
				const pdfjs = await import('pdfjs-dist');
				const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
				pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
				const antwort = await fetch(url);
				if (!antwort.ok) throw new Error(`Datei nicht abrufbar (${antwort.status})`);
				const daten = new Uint8Array(await antwort.arrayBuffer());
				ladeAuftrag = pdfjs.getDocument({ data: daten });
				dokument = await ladeAuftrag.promise;
				if (abgebrochen) return;
				seiten = dokument.numPages;
				gezeigt = Math.min(SEITEN_START, seiten);
			} catch (error) {
				fehler = (error as Error).message;
			} finally {
				laedt = false;
			}
		})();
		return () => {
			abgebrochen = true;
			void ladeAuftrag?.destroy();
		};
	});
</script>

<div class="pdf">
	{#if laedt}<p class="small muted">PDF wird geladen …</p>{/if}
	{#if fehler}<p class="small" style="color: var(--danger)">
			Vorschau nicht möglich: {fehler}. <a href="{url}?download=1">Herunterladen</a>
		</p>{/if}
	<div class="seiten">
		{#each nummern as n (n)}
			<canvas use:seiteZeichnen={n} aria-label="{titel}, Seite {n} von {seiten}"></canvas>
		{/each}
	</div>
	{#if gezeigt > 0 && gezeigt < seiten}
		<button type="button" class="btn btn-sm" onclick={() => (gezeigt = seiten)}>
			Alle {seiten} Seiten anzeigen
		</button>
	{/if}
</div>

<style>
	.pdf {
		display: grid;
		gap: 0.5rem;
	}
	.seiten {
		display: grid;
		gap: 0.5rem;
	}
	.seiten canvas {
		width: 100%;
		height: auto;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: #fff;
	}
</style>
