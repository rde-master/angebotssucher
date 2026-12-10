import { convert } from 'html-to-text';
import sanitizeHtml from 'sanitize-html';

/** Erlaubtes HTML für selbst geschriebene Mails, Vorlagen, Signaturen und Textbausteine. */
export function bereinigeEditorHtml(html: string): string {
	return sanitizeHtml(html, {
		allowedTags: [
			'p',
			'br',
			'strong',
			'b',
			'em',
			'i',
			'u',
			's',
			'a',
			'ul',
			'ol',
			'li',
			'h1',
			'h2',
			'h3',
			'h4',
			'blockquote',
			'hr',
			'span',
			'div',
			'code',
			'pre',
			'table',
			'thead',
			'tbody',
			'tr',
			'th',
			'td',
			'img'
		],
		allowedAttributes: {
			a: ['href', 'title', 'target', 'rel'],
			img: ['src', 'alt', 'width', 'height'],
			'*': ['style']
		},
		allowedStyles: {
			'*': {
				color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(/],
				'text-align': [/^(left|right|center|justify)$/],
				'font-weight': [/^\w+$/],
				'font-style': [/^\w+$/]
			}
		},
		allowedSchemes: ['http', 'https', 'mailto', 'tel'],
		allowedSchemesByTag: { img: ['https', 'data', 'cid'] }
	});
}

/** Text-Alternative zu einer HTML-Mail. */
export function htmlZuText(html: string): string {
	return convert(html, {
		wordwrap: 78,
		selectors: [
			{ selector: 'a', options: { hideLinkHrefIfSameAsText: true } },
			{ selector: 'img', format: 'skip' },
			{ selector: 'h1', options: { uppercase: false } },
			{ selector: 'h2', options: { uppercase: false } },
			{ selector: 'h3', options: { uppercase: false } },
			{ selector: 'table', options: { uppercaseHeaderCells: false } }
		]
	}).trim();
}

/** Text → einfaches HTML (für Mails ohne HTML-Teil, Zitate). */
export function textZuHtml(text: string): string {
	const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
	return esc
		.split(/\n{2,}/)
		.map((absatz) => `<p>${absatz.replace(/\n/g, '<br>')}</p>`)
		.join('');
}

/** Rahmen-HTML für ausgehende Mails (schlichte, gut lesbare Darstellung). */
export function mailDokument(inhalt: string): string {
	return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.5; color: #1f2937;">${inhalt}</body></html>`;
}

/**
 * Bereinigt das HTML empfangener Mails: keine Skripte, Formulare, Frames oder Event-Handler.
 * Darstellung erfolgt zusätzlich in einem iframe mit Sandbox und eigener CSP.
 */
export function bereinigeMailHtml(html: string): string {
	return sanitizeHtml(html, {
		allowedTags: sanitizeHtml.defaults.allowedTags.concat([
			'img',
			'font',
			'center',
			'span',
			'div',
			'u',
			's',
			'small',
			'big',
			'sup',
			'sub',
			'hr',
			'col',
			'colgroup',
			'caption'
		]),
		disallowedTagsMode: 'discard',
		allowedAttributes: {
			a: ['href', 'title', 'name'],
			img: ['src', 'alt', 'width', 'height', 'title'],
			font: ['color', 'face', 'size'],
			table: ['width', 'border', 'cellpadding', 'cellspacing', 'align', 'bgcolor'],
			td: ['width', 'colspan', 'rowspan', 'align', 'valign', 'bgcolor'],
			th: ['width', 'colspan', 'rowspan', 'align', 'valign', 'bgcolor'],
			tr: ['align', 'valign', 'bgcolor'],
			col: ['width', 'span'],
			'*': ['style', 'align', 'dir', 'class']
		},
		allowedSchemes: ['http', 'https', 'mailto', 'tel'],
		allowedSchemesByTag: { img: ['http', 'https', 'data', 'cid'] },
		allowProtocolRelative: false,
		parseStyleAttributes: false,
		// <style>-Blöcke werden verworfen; Inline-Styles bleiben (externe Ressourcen blockiert die CSP der Vorschau)
		nonTextTags: ['style', 'script', 'textarea', 'option', 'noscript', 'title', 'head']
	});
}
