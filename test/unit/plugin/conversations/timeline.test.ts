import * as React from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Timeline, TimelineTooltip } from 'src/plugin/conversations/TimelineGallery'

it.each([undefined, 0, 3, 6])('renders the timeline alone with focus at %s', (peek) => {
	const messages = Array.from({ length: 7 }, (_, i) => String(i))
	const html = render(React.createElement(Timeline, { messages, current: 2, peek }))
	expect(html.match(/<button/g)).toHaveLength(7)
	expect(html).toContain('aria-label="Message 3: 2" aria-current="location"')
	expect([...html.matchAll(/data-distance="(\d+)"/g)].map((m) => Number(m[1]))).toEqual(
		peek === undefined ? [] : messages.map((_, i) => Math.abs(i - peek))
	)
	expect(html).not.toContain('tooltip')
})
it.each([undefined, 'A reply', 'Long reply '.repeat(30)])(
	'renders a standalone tooltip %#',
	(reply) => {
		const html = render(React.createElement(TimelineTooltip, { prompt: 'Question', reply }))
		expect(html).toContain('<strong>Question</strong>')
		expect(html.includes('<span>')).toBe(!!reply)
		if (reply) expect(html).toContain(reply)
		expect(html).not.toContain('<button')
	}
)
