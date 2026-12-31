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
	expect(html).toContain('class="chat-markdown"')
	expect(html).toContain('class="atom-input-layout draft-composer" data-layout="stacked"')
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
	expect(html).toContain('class="chat-markdown"')
	expect(html).toContain('class="atom-input-layout draft-composer" data-layout="stacked"')
	expect(html).toContain('>How many jobs can run at once?</strong>')
	expect(html).toContain('>New comment</strong>')
	expect(html).not.toContain('>Conversation</strong>')
})

it('shows the timeline and matching exchange preview in the full conversation', async () => {
	const { default: TimelineGallery } = await import('src/plugin/conversations/TimelineGallery')
	const html = renderToStaticMarkup(React.createElement(TimelineGallery))
	const preview = html.split('id="preview-while-reading"')[1].split('</section>')[0]
	expect(preview).toContain('aria-label="Message timeline"')
	expect(preview).toContain('role="tooltip"')
	expect(preview).toContain('<strong>I moved the validation step before the queue.</strong>')
	expect(preview.match(/<article/g)).toHaveLength(14)
})

it('shows the four pin states without a drawing or conversation', async () => {
	const { default: Pins } = await import('src/plugin/conversations/CanvasPinsGallery')
	const section = renderToStaticMarkup(React.createElement(Pins))
		.split('id="pin-only"')[1]
		.split('</section>')[0]
	for (const label of ['At rest', 'Hovered', 'Keyboard focus', 'Selected'])
		expect(section).toContain('aria-label="' + label + ' pin"')
	expect(section.match(/<pre /g)).toHaveLength(4)
	expect(section).not.toMatch(/pin-stage|cc-popup|cc-pin-hint/)
})

it('renders named icon-only buttons with a toggle and a disabled example', async () => {
	const { default: Atoms } = await import('src/plugin/conversations/AtomsGallery')
	const section = renderToStaticMarkup(React.createElement(Atoms))
		.split('id="icon-buttons"')[1]
		.split('</section>')[0]
	expect(section.match(/data-icon-only="true"/g)).toHaveLength(4)
	expect(section).toContain('aria-label="Favorite"')
	expect(section).toContain('aria-pressed="false"')
	expect(section).toContain('disabled=""')
	expect(section).not.toContain('>Send message<')
})

it('shows the input layout with empty slots and no interactive controls', async () => {
	const { default: Atoms } = await import('src/plugin/conversations/AtomsGallery')
	const section = renderToStaticMarkup(React.createElement(Atoms))
		.split('id="input-layout"')[1]
		.split('</section>')[0]
	for (const label of ['Editor', 'Left actions', 'Right actions'])
		expect(section).toContain('<span>' + label + '</span>')
	expect(section).not.toMatch(/<button|<input|<textarea/)
})

it('uses the shared layout for plain inputs, growing replies and the Markdown composer', async () => {
	const { TextInput } = await import('src/plugin/components/atoms/TextInput')
	const { MarkdownComposer } = await import('src/plugin/conversations/MarkdownComposer')
	const plain = { value: 'test', placeholder: 'Search', onEdit() {} }
	const search = renderToStaticMarkup(React.createElement(TextInput, plain))
	expect(search).toContain('data-layout="inline"')
	expect(search).not.toContain('atom-input-trailing')
	const reply = renderToStaticMarkup(
		React.createElement(TextInput, {
			...plain,
			multiline: true,
			rightButton: { label: 'Send', icon: 'arrowUp', onClick() {} },
		})
	)
	const composer = renderToStaticMarkup(React.createElement(MarkdownComposer, { value: 'test' }))
	expect(composer).toContain('data-layout="stacked"')
	for (const html of [reply, composer]) {
		expect(html.match(/atom-input-layout/g)).toHaveLength(1)
		expect(html).toContain('atom-input-trailing')
		expect(html).toContain('data-icon-only="true"')
	}
})

it('renders isolated pin popovers beside state without a pin or canvas', async () => {
	const { default: Pins } = await import('src/plugin/conversations/CanvasPinsGallery')
	const html = renderToStaticMarkup(React.createElement(Pins))
	const samples = html.split('class="cc-example popover-sample"').slice(1)
	expect(samples).toHaveLength(10)
	for (const sample of samples) {
		const section = sample.split('</section>')[0]
		expect(section).toContain('State · JSON')
		expect(section).toContain('role="dialog"')
		expect(section).not.toMatch(/<canvas|class="cc-pin"|class="cc-sidebar"/)
	}
})
