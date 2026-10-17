import * as React from 'react'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import 'src/styles/feedback.css'
import 'src/styles/tldraw-theme-overrides.css'
import { createShapeId, Editor, TLComponents, Tldraw, toRichText } from 'tldraw'
import { GallerySection } from '../../../gallery/registry'
import { useGalleryTheme } from '../../../gallery/use-gallery-theme'
import { feedbackCommentIcon } from 'src/assets/data-icons'
import { TLDRAW_LICENSE_KEY } from 'src/tldraw/license'
import { ConsoleCapture } from './console-capture'
import {
	createFeedbackTool,
	FEEDBACK_ICON,
	FeedbackMode,
	FeedbackToolbar,
	feedbackToolOverrides,
} from './feedback-tool'
import { FeedbackOverlay } from './FeedbackOverlay'
import { CaptureContext } from './snapshot'
import { ATTACHMENT_FILES, FeedbackStore, MemoryFeedbackBackend } from './store'
import { EditorRegistry } from './targets'
import { FeedbackComment } from './types'

export const title = 'Feedback for Claude'

function seed(editor: Editor) {
	const frame = createShapeId('diagram')
	editor.createShape({
		id: frame,
		type: 'frame',
		x: 0,
		y: 0,
		props: { w: 720, h: 360, name: 'Pipeline' },
	})
	const steps = ['Parse', 'Layout', 'Render']
	const ids = steps.map((label, i) => {
		const id = createShapeId(label.toLowerCase())
		editor.createShape({
			id,
			type: 'geo',
			parentId: frame,
			x: 40 + i * 240,
			y: 120,
			props: {
				w: 160,
				h: 100,
				richText: toRichText(label),
				color: (['blue', 'green', 'violet'] as const)[i],
			},
		})
		return id
	})
	ids.slice(1).forEach((id, i) => {
		editor.createShape({
			type: 'arrow',
			parentId: frame,
			x: 0,
			y: 0,
			props: { start: { x: 200 + i * 240, y: 170 }, end: { x: 280 + i * 240, y: 170 } },
		})
		void id
	})
}

/** Stand-in for plugin UI chrome outside the canvas, to try marking non-canvas elements. */
function FakePluginChrome() {
	return (
		<div className="ptl-feedback-gallery-chrome" data-testid="fake-plugin-chrome">
			<span className="ptl-feedback-gallery-title">figures.md</span>
			<button data-testid="fake-export-button">Export</button>
			<button data-testid="fake-outline-button">Outline</button>
		</div>
	)
}

function CommentLog({ store, backend }: { store: FeedbackStore; backend: MemoryFeedbackBackend }) {
	const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store])
	const comments = useSyncExternalStore(subscribe, () => store.list())
	if (comments.length === 0) {
		return (
			<p className="ptl-feedback-hint">No comments yet. This is what Claude would see over MCP.</p>
		)
	}
	return (
		<div className="ptl-feedback-gallery-log">
			{[...comments].reverse().map((comment) => (
				<CommentRow key={comment.id} comment={comment} store={store} backend={backend} />
			))}
		</div>
	)
}

function CommentRow({
	comment,
	store,
	backend,
}: {
	comment: FeedbackComment
	store: FeedbackStore
	backend: MemoryFeedbackBackend
}) {
	const region = useBlobUrl(backend.files.get(`${comment.id}/${ATTACHMENT_FILES.regionPng}`))
	const full = useBlobUrl(backend.files.get(`${comment.id}/${ATTACHMENT_FILES.fullPng}`))
	const hasStore = backend.files.has(`${comment.id}/${ATTACHMENT_FILES.store}`)
	return (
		<details className="ptl-feedback-gallery-row" data-status={comment.status}>
			<summary>
				<strong>{comment.status === 'open' ? '●' : '✓'}</strong> {comment.text}
				<span className="ptl-feedback-hint"> — {comment.anchor.kind}</span>
			</summary>
			<div className="ptl-feedback-gallery-images">
				{region && <img src={region} alt="region" />}
				{full && <img src={full} alt="full window" />}
				{!region && !full && (
					<span className="ptl-feedback-hint">No screenshot (gallery has no window capture)</span>
				)}
			</div>
			<p className="ptl-feedback-hint">
				{comment.snapshot.console.length} console entries · store snapshot{' '}
				{hasStore ? 'saved' : 'skipped'}
			</p>
			<pre>{JSON.stringify({ anchor: comment.anchor, snapshot: comment.snapshot }, null, 2)}</pre>
			{comment.status === 'open' && (
				<button onClick={() => store.resolve(comment.id, 'Simulated fix from the gallery')}>
					Resolve as Claude
				</button>
			)}
		</details>
	)
}

function useBlobUrl(data: Uint8Array | string | undefined) {
	const url = useMemo(
		() =>
			data instanceof Uint8Array
				? URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type: 'image/png' }))
				: undefined,
		[data]
	)
	useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url])
	return url
}

const components: TLComponents = { Toolbar: FeedbackToolbar }
const assetUrls = { icons: { [FEEDBACK_ICON]: feedbackCommentIcon } }

function FeedbackStory() {
	const theme = useGalleryTheme()
	const [editor, setEditor] = useState<Editor>()
	const services = useMemo(() => {
		const backend = new MemoryFeedbackBackend()
		const store = new FeedbackStore(backend)
		const registry = new EditorRegistry()
		const capture = new ConsoleCapture()
		const ctx: CaptureContext = { registry, console: capture, pluginVersion: 'gallery' }
		const mode = new FeedbackMode()
		const tools = [createFeedbackTool(mode)]
		return { backend, store, registry, capture, ctx, mode, tools }
	}, [])

	const active = useSyncExternalStore(
		useCallback((cb: () => void) => services.mode.subscribe(cb), [services]),
		() => services.mode.active
	)

	useEffect(() => {
		services.capture.install(console, window)
		console.warn('Gallery: example warning so the console buffer has something in it')
		return () => services.capture.dispose()
	}, [services])
	useEffect(() => {
		editor?.user.updateUserPreferences({ colorScheme: theme })
	}, [editor, theme])
	useEffect(() => {
		if (!editor) return
		return services.registry.register({ editor, filePath: 'figures.md' })
	}, [editor, services])

	return (
		<div className="ptl-feedback-gallery">
			<div className="ptl-feedback-gallery-app">
				<FakePluginChrome />
				<div style={{ height: 420 }}>
					<Tldraw
						licenseKey={TLDRAW_LICENSE_KEY}
						autoFocus={false}
						tools={services.tools}
						overrides={feedbackToolOverrides}
						components={components}
						assetUrls={assetUrls}
						onMount={(mounted) => {
							mounted.run(() => seed(mounted), { history: 'ignore' })
							mounted.zoomToFit({ animation: { duration: 0 } })
							setEditor(mounted)
						}}
					/>
				</div>
			</div>
			<CommentLog store={services.store} backend={services.backend} />
			<FeedbackOverlay
				ctx={services.ctx}
				store={services.store}
				active={active}
				onActiveChange={(value) => services.mode.set(value)}
			/>
		</div>
	)
}

export default function FeedbackGallery() {
	return (
		<GallerySection
			title="Overlay"
			description="Pick the speech-bubble tool at the end of the toolbar (or Shift+/), then drag to circle shapes on the canvas or UI in the fake toolbar, or click a single button. Type a comment and send it. The log below shows exactly what's stored and served to Claude; “Resolve as Claude” simulates resolve_comment. Badges follow the shapes as you pan. In Obsidian, screenshots come from Electron's window capture; here only canvas marks get an image."
		>
			<FeedbackStory />
		</GallerySection>
	)
}
