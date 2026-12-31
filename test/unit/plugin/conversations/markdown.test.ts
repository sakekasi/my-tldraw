import * as React from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { expect, it } from 'vitest'
import { MarkdownMessage } from 'src/plugin/conversations/MarkdownMessage'
const html = (body: string) => render(React.createElement(MarkdownMessage, { body }))
it('renders GFM with disabled tasks and line breaks', () => {
	const result = html('## Title\n\n- [x] **Done**\n- [ ] ~~Later~~\n\n> a\nb\n\n| x |\n|---|\n|1|')
	for (const part of ['<h2>', '<strong>', 'disabled', '<del>', '<blockquote>', '<br', '<table>'])
		expect(result).toContain(part)
})
it('keeps unsafe markup and embeds inert', () => {
	const result = html(
		'<script>alert(1)</script>\n\n[bad](javascript:alert) ![image](https://example.org) [[note]]'
	)
	expect(result).not.toMatch(/<script|<img|href=/)
	expect(result).toContain('[[note]]')
})
it('highlights a known language and escapes unknown code', () => {
	const result = html('~~~ts\nconst x = 5\n~~~\n\n~~~unknown\n<script>\n~~~')
	expect(result).toContain('hljs-keyword')
	expect(result).toContain('&lt;script&gt;')
	expect(result.match(/aria-label="Copy code"/g)).toHaveLength(2)
	expect(result).toContain('aria-label="Copy message"')
	expect(result).not.toContain('>Copy code<')
	expect(result).not.toContain('>Copy message<')
})
