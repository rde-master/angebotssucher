import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

/** Markdown → bereinigtes HTML (für Notizen, Changelog). */
export function renderMarkdown(text: string): string {
	const html = marked.parse(text, { async: false, gfm: true, breaks: true });
	return sanitizeHtml(html, {
		allowedTags: sanitizeHtml.defaults.allowedTags.concat(['h1', 'h2', 'del', 'input']),
		allowedAttributes: {
			a: ['href', 'title', 'rel', 'target'],
			input: ['type', 'checked', 'disabled'],
			code: ['class']
		},
		allowedSchemes: ['http', 'https', 'mailto', 'tel'],
		transformTags: {
			a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer', target: '_blank' })
		}
	});
}
