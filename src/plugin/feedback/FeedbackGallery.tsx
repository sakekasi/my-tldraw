import * as React from 'react'
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import 'src/styles/feedback.css'
import 'src/styles/outline-panel.css'
import 'src/styles/tldraw-theme-overrides.css'
import { createShapeId, Editor, TLComponents, Tldraw, toRichText } from 'tldraw'
import { GallerySection } from '../../../gallery/registry'
import { useGalleryTheme } from '../../../gallery/use-gallery-theme'
import { feedbackCommentIcon } from 'src/assets/data-icons'
import { TLDRAW_LICENSE_KEY } from 'src/tldraw/license'
import { OutlinePanel } from 'src/tldraw/outline/OutlinePanel'
import { ConsoleCapture } from './console-capture'
import {
	createFeedbackTool,
	FEEDBACK_ICON,
	FeedbackMode,
	FeedbackToolbar,
	feedbackToolOverrides,
} from 'src/tldraw/feedback/feedback-tool'
import { FeedbackOverlay } from './FeedbackOverlay'
import { FeedbackSection } from './FeedbackSection'
import { SketchyBadge, SketchyFilters, SketchyVariant } from './SketchyBadge'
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
				<button onClick={() => void store.resolve(comment.id, 'Simulated fix from the gallery')}>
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

function emptySnapshot(): FeedbackComment['snapshot'] {
	const box = { x: 0, y: 0, w: 0, h: 0 }
	return {
		lasso: [],
		screenBounds: box,
		viewport: { width: 0, height: 0, devicePixelRatio: 1 },
		theme: 'light',
		console: [],
	}
}

async function seedComments(store: FeedbackStore, editor: Editor) {
	const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000)
	const canvas = (label: string, filePath = 'figures.md') => {
		const id = createShapeId(label.toLowerCase())
		return {
			kind: 'canvas' as const,
			filePath,
			pageId: editor.getCurrentPageId(),
			shapeIds: [id],
			pageBounds: editor.getShapePageBounds(id) ?? { x: 0, y: 0, w: 100, h: 100 },
		}
	}
	const comments: [string, FeedbackComment['anchor'], number, string?][] = [
		[
			'Parse box label is too small to read',
			canvas('Parse'),
			300,
			'Bumped default label size to m for geo shapes.',
		],
		[
			'Arrow between Layout and Render overlaps the box edge',
			canvas('Layout'),
			120,
			'Arrows now bind with a 4px gap.',
		],
		[
			'Export button should be disabled while exporting',
			{
				kind: 'ui',
				selector: '[data-testid=fake-export-button]',
				componentName: 'ExportButton',
				screenBounds: { x: 0, y: 0, w: 0, h: 0 },
			},
			90,
			'Added a pending state; the button disables until the file is written.',
		],
		[
			'Same issue on the other diagram',
			canvas('Parse', 'other.md'),
			60,
			'Fixed by the same change.',
		],
		['Render box color clashes in dark mode', canvas('Render'), 5],
	]
	// Sequential, so the log keeps the given order.
	await comments.reduce(async (prev, [text, anchor, minutes, note]) => {
		await prev
		const id = `gallery-${text.length}-${minutes}`
		await store.add({
			id,
			createdAt: ago(minutes).toISOString(),
			text,
			anchor,
			snapshot: emptySnapshot(),
			status: 'open',
		})
		if (note) await store.resolve(id, note, ago(minutes - 2))
	}, Promise.resolve())
}

function SidebarStory() {
	const theme = useGalleryTheme()
	const [editor, setEditor] = useState<Editor>()
	const store = useMemo(() => new FeedbackStore(new MemoryFeedbackBackend()), [])
	const components = useMemo<TLComponents>(
		() => ({
			// eslint-disable-next-line @eslint-react/no-nested-component-definitions -- Memoized tldraw slot captures this story’s feedback store.
			MenuPanel: () => (
				<OutlinePanel
					title="figures"
					feedback={<FeedbackSection store={store} filePath="figures.md" />}
				/>
			),
		}),
		[store]
	)
	useEffect(() => {
		editor?.user.updateUserPreferences({ colorScheme: theme })
	}, [editor, theme])
	return (
		<div style={{ height: 560 }}>
			<Tldraw
				licenseKey={TLDRAW_LICENSE_KEY}
				autoFocus={false}
				components={components}
				onMount={(mounted) => {
					mounted.run(
						() => {
							seed(mounted)
							mounted.updateDocumentSettings({
								meta: { outlinePanel: { collapsed: false, width: 280 } },
							})
						},
						{ history: 'ignore' }
					)
					mounted.zoomToFit({ animation: { duration: 0 } })
					void seedComments(store, mounted)
					setEditor(mounted)
				}}
			/>
		</div>
	)
}

const SKETCHY_VARIANTS: { variant: SketchyVariant; name: string }[] = [
	{ variant: 'crayon', name: 'Crayon' },
	{ variant: 'pencil', name: 'Pencil' },
	{ variant: 'blob', name: 'Ink blob' },
]

function SketchyBadgeStory() {
	const bgs = ['var(--background-primary)', '#f5f1e8', '#1e1e1e']
	return (
		<div>
			<SketchyFilters />
			{bgs.map((bg) => (
				<div key={bg} style={{ background: bg }}>
					{SKETCHY_VARIANTS.map(({ variant, name }) => (
						<div key={variant} className="ptl-sketchy-row">
							<span className="ptl-sketchy-row-name" style={{ color: bg === '#1e1e1e' ? '#aaa' : undefined }}>
								{name}
							</span>
							{[1, 2, 3, 12].map((n) => (
								<SketchyBadge key={n} variant={variant} label={String(n)} seed={n * 7} />
							))}
							<SketchyBadge variant={variant} label="✓" seed={99} resolved />
						</div>
					))}
				</div>
			))}
			<div className="ptl-sketchy-row" style={{ zoom: 3 }}>
				{SKETCHY_VARIANTS.map(({ variant }) => (
					<SketchyBadge key={variant} variant={variant} label="4" seed={28} />
				))}
			</div>
		</div>
	)
}

export default function FeedbackGallery() {
	return (
		<>
			<GallerySection
				title="Sketchy badges (prototype)"
				description="Three hand-drawn takes on the comment badge, on light, paper and dark backgrounds. Crayon: SVG turbulence wobble + waxy grain. Pencil: rough.js-style jittered double ring with graphite grain. Ink blob: jittered paths, no filter (cheapest)."
			>
				<SketchyBadgeStory />
			</GallerySection>
			<GallerySection
				title="Sidebar list"
				description="The outline panel's Feedback section. Filter by open/resolved/all; resolved comments show Claude's note. Click a comment anchored on this canvas to pan to it; comments on other files or UI show where they live instead."
			>
				<SidebarStory />
			</GallerySection>
			<GallerySection
				title="Overlay"
				description="Pick the speech-bubble tool at the end of the toolbar (or Shift+/), then drag to circle shapes on the canvas or UI in the fake toolbar, or click a single button. Type a comment and send it. The log below shows exactly what's stored and served to Claude; “Resolve as Claude” simulates resolve_comment. Badges follow the shapes as you pan. In Obsidian, screenshots come from Electron's window capture; here only canvas marks get an image."
			>
				<FeedbackStory />
			</GallerySection>
		</>
	)
}
