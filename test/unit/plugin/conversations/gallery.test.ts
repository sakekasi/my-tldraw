import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import Gallery from 'src/plugin/conversations/CanvasConversationsGallery'
vi.mock('react', async (importOriginal) => {
	const react = await importOriginal<typeof React>()
	return {
		...react,
		useLayoutEffect: react.useEffect,
		useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) => snapshot(),
	}
})

it('pairs one interactive inbox and ten fixed previews with their own JSON', () => {
	const html = renderToStaticMarkup(React.createElement(Gallery))
	expect(html.match(/<pre /g)).toHaveLength(11)
	expect(html.match(/<fieldset /g)).toHaveLength(11)
	expect(html.match(/<fieldset disabled/g)).toHaveLength(10)
	expect(html).not.toContain('<select')
	expect(html).toContain('Could not send.')
	expect(html).toContain('No conversations yet.')
})
