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

it('pairs one interactive inbox and eleven fixed previews with their own JSON', () => {
	const html = renderToStaticMarkup(React.createElement(Gallery))
	expect(html).toContain('class="chat-markdown"')
	expect(html).toContain('class="atom-input-layout draft-composer" data-layout="stacked"')
	expect(html.match(/<pre /g)).toHaveLength(12)
	expect(html.match(/<fieldset /g)).toHaveLength(12)
	expect(html.match(/<fieldset disabled/g)).toHaveLength(11)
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
	const edge = html.split('id="new-comment-at-the-canvas-edge"')[1].split('</section>')[0]
	expect(edge).toMatch(/class="cc-panel cc-popup".*aria-label="Send message"/s)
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
	expect(samples).toHaveLength(11)
	for (const sample of samples) {
		const section = sample.split('</section>')[0]
		expect(section).toContain('State · JSON')
		expect(section).toContain('role="dialog"')
		expect(section).not.toMatch(/<canvas|class="cc-pin"|class="cc-sidebar"/)
	}
})

it('isolates numbered annotation pins and quote cards in their own galleries', async () => {
	const { default: Pins } = await import('src/plugin/conversations/AnnotationPinGallery')
	const { default: Cards } = await import('src/plugin/conversations/AnnotationCardGallery')
	const pins = renderToStaticMarkup(React.createElement(Pins))
	const cards = renderToStaticMarkup(React.createElement(Cards))
	expect(pins).toContain('aria-label="Annotation 12"')
	expect(pins).not.toContain('class="annotation-card"')
	expect(cards.split('id="quote-only"')[1].split('</section>')[0]).not.toContain('<small>')
	expect(cards).toContain('“Anchored popover”')
	for (const html of [pins, cards]) {
		expect(html.match(/Codex reference/g)).toHaveLength(3)
		expect(html.match(/Live state · JSON/g)).toHaveLength(1)
		expect(html).toContain('aria-pressed="true"')
		expect(html).toContain('data-focused="true"')
	}
})

it('previews optional comments and highlighted excerpts separately', async () => {
	const { default: Editor } = await import('src/plugin/conversations/AnnotationEditorGallery')
	const { default: Highlight } = await import('src/plugin/conversations/PassageHighlightGallery')
	const editor = renderToStaticMarkup(React.createElement(Editor))
	const highlights = renderToStaticMarkup(React.createElement(Highlight))
	expect(editor).toContain('aria-label="Add annotation"')
	expect(editor).toContain('data-layout="inline"')
	expect(editor).toContain('id="multiline-comment"')
	expect(highlights).toContain('id="overlapping-passages"')
	expect(highlights).toContain('id="annotated-message"')
	expect(highlights).toContain('aria-label="Annotation 2"')
	for (const html of [editor, highlights]) {
		expect(html).toContain('Codex reference')
		expect(html.match(/Live state · JSON/g)).toHaveLength(1)
	}
})

it('pairs strip and anchored editor examples with original references', async () => {
	const { default: Strip } = await import('src/plugin/conversations/AnnotationStripGallery')
	const { default: Anchor } = await import('src/plugin/conversations/AnchoredAnnotationEditorGallery')
	const strip = renderToStaticMarkup(React.createElement(Strip))
	const anchor = renderToStaticMarkup(React.createElement(Anchor))
	expect(strip).toContain('id="hidden-selection"')
	expect(strip).toContain('Remove all')
	expect(strip).toContain('aria-label="Edit annotation 3"')

	expect(strip).toContain('aria-label="Draft annotations"')
	expect(anchor).toContain('id="near-top-edge"')
	expect(anchor).toContain('id="wrapped-selection"')
	for (const html of [strip, anchor]) {
		expect(html).toContain('Codex reference')
		expect(html.match(/Live state · JSON/g)).toHaveLength(1)
	}
})

it('renders one Markdown body for overlapping pins and one editor at a time', async () => {
	const { default: Gallery } = await import('src/plugin/conversations/AnnotatedMessageGallery')
	const html = renderToStaticMarkup(React.createElement(Gallery))
	const section = html.split('id="overlapping-annotations"')[1].split('</section>')[0]
	expect(section.match(/class="chat-markdown"/g)).toHaveLength(1)
	expect(section.match(/class="annotation-pin"/g)).toHaveLength(2)
	expect(section.match(/class="annotation-editor"/g)).toHaveLength(1)
	expect(html).toContain('Codex reference')
})
it('places annotation cards inside the composer before the editor', async () => {
	const { default: Gallery } = await import('src/plugin/conversations/AnnotatedComposerGallery')
	const html = renderToStaticMarkup(React.createElement(Gallery))
	const section = html.split('id="annotations-only"')[1].split('</section>')[0]
	expect(section).toMatch(/draft-composer.*annotation-strip.*annotation-card/s)
	expect(html).toContain('Codex reference')
})
it('pairs the draft card with a numbered source pin in the interactive thread', async () => {
	const { default: Gallery } = await import('src/plugin/conversations/AnnotatedConversationGallery')
	const html = renderToStaticMarkup(React.createElement(Gallery))
	expect(html.match(/class="passage-text"/g)).toHaveLength(3)
	expect(html).toMatch(/aria-label="Annotation 1".*draft-composer.*annotation-card.*Send message/s)
})

it('renders an accessible overflow pill for empty and counted states', async () => {
	const { OverflowButton } = await import('src/plugin/components/atoms/Button')
	for (const [hiddenCount, display] of [
		[0, '…'],
		[2, '+2'],
		[12, '+12'],
	] as const) {
		const html = renderToStaticMarkup(
			React.createElement(OverflowButton, { hiddenCount, label: 'More items' })
		)
		expect(html).toContain('aria-label="More items"')
		expect(html).toContain('>' + display + '</button>')
	}
})
it('uses the overflow button for the strip and both composer contexts', async () => {
	for (const { default: Gallery } of [
		await import('src/plugin/conversations/AnnotationStripGallery'),
		await import('src/plugin/conversations/AnnotatedComposerGallery'),
		await import('src/plugin/conversations/AnnotatedConversationGallery'),
	]) {
		const html = renderToStaticMarkup(React.createElement(Gallery))
		expect(html).toMatch(
			/atom-overflow-button[^>]*aria-label="Manage annotations"|aria-label="Manage annotations"[^>]*atom-overflow-button/
		)
	}
})

it('renders saved quotes and a pending annotation in both production surfaces', async () => {
	const { default: Pins } = await import('src/plugin/conversations/CanvasPinsGallery')
	for (const Component of [Gallery, Pins]) {
		const section = renderToStaticMarkup(React.createElement(Component))
			.split(Component === Pins ? 'id="popover-contextual-replies"' : 'id="contextual-replies"')[1]
			.split('</section>')[0]
		expect(section).toContain('class="annotation-pin"')
		expect(section).toContain('class="annotation-card"')
		expect(section).toContain('aria-label="Manage annotations"')
	}
})
it('previews a relocated sent excerpt without adding a draft pin', async () => {
	const { default: Gallery } = await import('src/plugin/conversations/AnnotatedMessageGallery')
	const html = renderToStaticMarkup(React.createElement(Gallery))
		.split('id="revisited-passage"')[1]
		.split('</section>')[0]
	expect(html).toContain('Updated. Keep the <strong>first retry</strong>')
	expect(html).not.toContain('class="annotation-pin"')
})
it('animates sent passage visits while keeping persistent highlights steady', async () => {
	const { PassageFlash } = await import('src/plugin/conversations/AnnotatedMessage')
	const { visitDuration } = await import('src/plugin/conversations/passageVisit')
	const box = { top: 1, left: 2, width: 70, height: 16 }
	const render = (visitKey?: number) =>
		renderToStaticMarkup(React.createElement(PassageFlash, { box, visitKey }))
	expect(render(1)).toContain('animation-duration:' + visitDuration + 'ms')
	expect(render(2)).toContain('data-visit="2"')
	expect(render()).not.toContain('animation-duration')
	expect(render()).not.toContain('data-visit=')
})

it('pairs the snippet example with an editable composer and shared typography enabled', async () => {
	const { default: Composer } = await import('src/plugin/conversations/ComposerGallery')
	const html = renderToStaticMarkup(React.createElement(Composer))
	const demo = html.split('class="type-demo"')[1].split('Interactive comparison')[0]
	expect(demo).toContain('data-shared="true" data-snippet="true"')
	expect(demo).toContain('<h1>world</h1>')
	expect(demo).toContain('<p>hello</p>')
	expect(demo).toContain('draft-composer')
})

it('offers a separate detach control on draft cards only', async () => {
	const { AnnotationCard } = await import('src/plugin/conversations/AnnotationControls')
	const props = { selected: false, quote: 'first retry', comment: '' }
	const render = (onDetach?: () => void) =>
		renderToStaticMarkup(React.createElement(AnnotationCard, { ...props, onDetach }))
	expect(render()).not.toContain('annotation-detach')
	expect(render(() => {})).toMatch(/<\/button><button[^>]+annotation-detach/)
	for (const { default: Example } of [
		await import('src/plugin/conversations/AnnotationCardGallery'),
		await import('src/plugin/conversations/AnnotationStripGallery'),
		await import('src/plugin/conversations/AnnotatedComposerGallery'),
		await import('src/plugin/conversations/AnnotatedConversationGallery'),
	]) {
		expect(renderToStaticMarkup(React.createElement(Example))).toContain(
			'aria-label="Detach annotation:'
		)
	}
})
