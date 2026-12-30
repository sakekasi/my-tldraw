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

vi.mock('../../../../gallery/use-gallery-theme', () => ({ useGalleryTheme: () => 'light' }))

it('shows the conversation title on a pin and keeps the new comment prompt', async () => {
	const { default: Pins } = await import('src/plugin/conversations/CanvasPinsGallery')
	const html = renderToStaticMarkup(React.createElement(Pins))
	expect(html).toContain('>How many jobs can run at once?</strong>')
	expect(html).toContain('>New comment</strong>')
	expect(html).not.toContain('>Conversation</strong>')
})
