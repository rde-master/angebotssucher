import { describe, expect, it } from 'vitest';
import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
	it('rendert Markdown', () => {
		expect(renderMarkdown('**fett**')).toContain('<strong>fett</strong>');
	});
	it('entfernt Skripte und gefährliche Links', () => {
		const html = renderMarkdown('<script>alert(1)</script>[x](javascript:alert(1))');
		expect(html).not.toContain('<script');
		expect(html).not.toContain('href="javascript:');
	});
});
