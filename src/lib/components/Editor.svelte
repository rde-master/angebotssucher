<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { Editor as TEditor } from '@tiptap/core';
	import { PLATZHALTER, unbekanntePlatzhalter } from '#lib/platzhalter.js';

	type Baustein = { id: number; name: string; kuerzel: string | null; html: string };
	let {
		name,
		wert = $bindable(''),
		label = 'Text',
		platzhalter = true,
		textbausteine = [],
		hoehe = '14rem',
		onaenderung
	}: {
		name: string;
		wert?: string;
		label?: string;
		platzhalter?: boolean;
		textbausteine?: Baustein[];
		hoehe?: string;
		onaenderung?: (html: string) => void;
	} = $props();

	let element: HTMLDivElement | undefined = $state();
	let editor: TEditor | undefined = $state();
	let tick = $state(0);
	let unbekannt = $derived(platzhalter ? unbekanntePlatzhalter(wert) : []);

	onMount(async () => {
		const [{ Editor }, { default: StarterKit }] = await Promise.all([
			import('@tiptap/core'),
			import('@tiptap/starter-kit')
		]);
		editor = new Editor({
			element,
			extensions: [
				StarterKit.configure({
					heading: { levels: [2, 3] },
					link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
					codeBlock: false,
					code: false
				})
			],
			content: wert,
			editorProps: {
				attributes: {
					class: 'prose editor-inhalt',
					role: 'textbox',
					'aria-multiline': 'true',
					'aria-label': label
				}
			},
			onTransaction: () => {
				tick++;
			},
			onUpdate: ({ editor: e }) => {
				kuerzelPruefen(e);
				wert = e.isEmpty ? '' : e.getHTML();
				onaenderung?.(wert);
			}
		});
	});

	onDestroy(() => editor?.destroy());

	/** Textbaustein per Kürzel: „;kuerzel “ wird durch den Baustein ersetzt. */
	function kuerzelPruefen(e: TEditor) {
		if (textbausteine.length === 0) return;
		const { from } = e.state.selection;
		const davor = e.state.doc.textBetween(Math.max(0, from - 25), from, '\n', '\n');
		const m = /;([a-z0-9äöüß_-]+)\s$/i.exec(davor);
		if (!m) return;
		const b = textbausteine.find((t) => t.kuerzel?.toLowerCase() === m[1].toLowerCase());
		if (!b) return;
		queueMicrotask(() =>
			e
				.chain()
				.focus()
				.deleteRange({ from: from - m[0].length, to: from })
				.insertContent(b.html)
				.run()
		);
	}

	export function setzeInhalt(html: string) {
		editor?.commands.setContent(html, { emitUpdate: true });
	}

	function einfuegen(text: string) {
		editor?.chain().focus().insertContent(text).run();
	}

	function link() {
		if (!editor) return;
		const alt = editor.getAttributes('link').href as string | undefined;
		const url = prompt('Link-Adresse (leer = Link entfernen)', alt ?? 'https://');
		if (url === null) return;
		if (!url.trim()) editor.chain().focus().unsetLink().run();
		else editor.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
	}

	const aktiv = (typ: string, attrs?: Record<string, unknown>) => {
		void tick;
		return editor?.isActive(typ, attrs) ?? false;
	};
</script>

<div class="editor" style="--hoehe: {hoehe}">
	<div class="leiste" role="toolbar" aria-label="Formatierung">
		<button
			type="button"
			class:an={aktiv('bold')}
			onclick={() => editor?.chain().focus().toggleBold().run()}
			title="Fett"
			aria-label="Fett"
		>
			<b>F</b>
		</button>
		<button
			type="button"
			class:an={aktiv('italic')}
			onclick={() => editor?.chain().focus().toggleItalic().run()}
			title="Kursiv"
			aria-label="Kursiv"
		>
			<i>K</i>
		</button>
		<button
			type="button"
			class:an={aktiv('underline')}
			onclick={() => editor?.chain().focus().toggleUnderline().run()}
			title="Unterstrichen"
			aria-label="Unterstrichen"
		>
			<u>U</u>
		</button>
		<span class="trenner"></span>
		<button
			type="button"
			class:an={aktiv('heading', { level: 2 })}
			onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
			title="Überschrift"
			aria-label="Überschrift"
		>
			H
		</button>
		<button
			type="button"
			class:an={aktiv('bulletList')}
			onclick={() => editor?.chain().focus().toggleBulletList().run()}
			title="Aufzählung"
			aria-label="Aufzählung"
		>
			•
		</button>
		<button
			type="button"
			class:an={aktiv('orderedList')}
			onclick={() => editor?.chain().focus().toggleOrderedList().run()}
			title="Nummerierte Liste"
			aria-label="Nummerierte Liste"
		>
			1.
		</button>
		<button
			type="button"
			class:an={aktiv('blockquote')}
			onclick={() => editor?.chain().focus().toggleBlockquote().run()}
			title="Zitat"
			aria-label="Zitat"
		>
			❝
		</button>
		<button type="button" class:an={aktiv('link')} onclick={link} title="Link" aria-label="Link">
			🔗
		</button>
		<span class="trenner"></span>
		<button
			type="button"
			onclick={() => editor?.chain().focus().undo().run()}
			title="Rückgängig"
			aria-label="Rückgängig"
		>
			↶
		</button>
		<button
			type="button"
			onclick={() => editor?.chain().focus().redo().run()}
			title="Wiederholen"
			aria-label="Wiederholen"
		>
			↷
		</button>
		<span class="spacer"></span>
		{#if platzhalter}
			<select
				aria-label="Platzhalter einfügen"
				onchange={(e) => {
					if (e.currentTarget.value) einfuegen(`{{${e.currentTarget.value}}}`);
					e.currentTarget.value = '';
				}}
			>
				<option value="">Platzhalter …</option>
				{#each PLATZHALTER as p (p.name)}<option value={p.name} title={p.beschreibung}>
						{`{{${p.name}}}`}
					</option>{/each}
			</select>
		{/if}
		{#if textbausteine.length}
			<select
				aria-label="Textbaustein einfügen"
				onchange={(e) => {
					const b = textbausteine.find((t) => String(t.id) === e.currentTarget.value);
					if (b) editor?.chain().focus().insertContent(b.html).run();
					e.currentTarget.value = '';
				}}
			>
				<option value="">Textbaustein …</option>
				{#each textbausteine as b (b.id)}<option value={b.id}>
						{b.name}{b.kuerzel ? ` (;${b.kuerzel})` : ''}
					</option>{/each}
			</select>
		{/if}
	</div>
	<div bind:this={element} class="flaeche"></div>
	{#if !editor}<noscript>Der Editor benötigt JavaScript.</noscript>{/if}
	<input type="hidden" {name} value={wert} />
</div>
{#if unbekannt.length}
	<p class="small" style="color: var(--warning); margin: 0.3rem 0 0">
		Unbekannte Platzhalter: {unbekannt.map((u) => `{{${u}}}`).join(', ')}
	</p>
{/if}

<style>
	.editor {
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-sm);
		background: var(--bg-elev);
		overflow: hidden;
	}
	.leiste {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		align-items: center;
		padding: 0.3rem;
		border-bottom: 1px solid var(--border);
		background: var(--bg-sunken);
	}
	.leiste button {
		min-width: 2rem;
		height: 2rem;
		border: 1px solid transparent;
		border-radius: 4px;
		background: transparent;
		color: var(--text);
		cursor: pointer;
		font: inherit;
	}
	.leiste button:hover {
		background: var(--bg-hover);
	}
	.leiste button.an {
		background: var(--primary-soft);
		color: var(--primary);
		border-color: color-mix(in srgb, var(--primary) 40%, transparent);
	}
	.leiste select {
		width: auto;
		padding: 0.2rem 0.4rem;
		font-size: 0.85rem;
	}
	.trenner {
		width: 1px;
		height: 1.4rem;
		background: var(--border);
		margin: 0 0.25rem;
	}
	.flaeche :global(.editor-inhalt) {
		min-height: var(--hoehe);
		padding: 0.7rem 0.9rem;
		outline: none;
	}
	.flaeche :global(.editor-inhalt p) {
		margin: 0 0 0.6em;
	}
</style>
