import * as React from 'react'
import { createShapeId, Editor, Tldraw, TLPageId, toRichText, useValue } from 'tldraw'
import { GallerySection } from '../../../gallery/registry'
import { useGalleryTheme } from '../../../gallery/use-gallery-theme'

import '../components/atoms/text-input.css'
import { TextInput } from '../components/atoms/TextInput'
import '../../styles/conversations.css'
import { TLDRAW_LICENSE_KEY } from '../../tldraw/license'
import './gallery.css'
import { Anchor, Conversation, emptyModel, Session } from './model'
import { Pin } from './Pin'
import { position } from './position'
import { Sidebar } from './Sidebar'

export const title = 'Canvas pins'
const shapeId = createShapeId('worker')
const page = 'page:page' as TLPageId
const scenes = [
	['shape', 'Shape anchor'],
	['page', 'Canvas anchor'],
	['hover', 'Hover preview'],
	['new', 'New comment'],
	['thread', 'Selected conversation'],
	['sidebar', 'Expanded sidebar'],
	['resolved', 'Resolved pin'],
] as const
function thread(id: string, anchor: Anchor, pageId = page): Conversation {
	const now = new Date().toISOString()
	return {
		id,
		anchor,
		pageId,
		drawingId: 'pipeline',
		createdAt: now,
		updatedAt: now,
		sentMessageIds: [],
		status: 'open',
	}
}
function sample(scene: string) {
	const m = emptyModel({ id: 'pipeline', vaultPath: 'Pipeline.md' })
	function add(id: string, anchor: Anchor, body: string) {
		const t = thread(id, anchor)
		m.conversations[id] = t
		if (scene === 'new') return
		const key = id + '-initial'
		t.sentMessageIds = [key]
		m.messages[key] = {
			id: key,
			conversationId: id,
			body,
			createdAt: t.createdAt,
			sentAt: t.createdAt,
			authorId: 'example',
			annotationIds: [],
			attachmentIds: [],
		}
	}
	if (scene !== 'page')
		add(
			'worker',
			{ kind: 'shape', shapeId, point: { x: 145, y: 12 } },
			'How many jobs can run at once?'
		)
	if (scene === 'page' || scene === 'live')
		add('space', { kind: 'page', point: { x: 102, y: 258 } }, 'Leave room here for the retry path.')
	if (scene === 'hover') m.ui.hoveredConversationId = 'worker'
	if (scene === 'new' || scene === 'thread') m.ui.popup = 'worker'
	if (scene === 'sidebar') m.ui.detail = 'worker'
	if (scene === 'resolved')
		Object.assign(m.conversations.worker, { status: 'resolved', resolutionReason: 'manual' })
	return new Session(m, { local() {}, async save() {}, onError() {} })
}
function Layer({
	session,
	editor,
	reveal,
}: {
	session: Session
	editor: Editor
	reveal: () => void
}) {
	const m = React.useSyncExternalStore(session.subscribe, session.snapshot)
	const pins = useValue(
		'gallery pins',
		() => {
			const { w, h } = editor.getViewportScreenBounds()
			return Object.values(m.conversations).flatMap((t) => {
				if (t.status !== 'open' || t.pageId !== editor.getCurrentPageId()) return []
				const p = position(editor, t)
				if (!p) return []
				const { x, y } = editor.pageToViewport(p)
				return [{ t, x, y, w, h }]
			})
		},
		[editor, m.conversations]
	)
	return (
		<>
			{pins.map((pin) => (
				<Pin
					key={pin.t.id}
					{...pin}
					session={session}
					expand={() => {
						session.view({ popup: undefined, detail: pin.t.id })
						reveal()
					}}
				/>
			))}
		</>
	)
}
function Playground({ session, reveal }: { session: Session; reveal: () => void }) {
	const theme = useGalleryTheme()
	const [editor, setEditor] = React.useState<Editor>()
	const [placing, setPlacing] = React.useState(false)
	React.useEffect(() => {
		editor?.user.updateUserPreferences({ colorScheme: theme })
	}, [editor, theme])
	function place(e: React.PointerEvent) {
		if (!editor || e.button !== 0) return
		e.stopPropagation()
		const point = editor.screenToPage({ x: e.clientX, y: e.clientY })
		const shape = editor.getShapeAtPoint(point, { hitInside: true })
		const { x, y } = shape ? editor.getPointInShapeSpace(shape, point) : point
		const anchor: Anchor = shape
			? { kind: 'shape', shapeId: shape.id, point: { x, y } }
			: { kind: 'page', point: { x, y } }
		session.dispatch({
			type: 'Place',
			thread: thread(crypto.randomUUID(), anchor, editor.getCurrentPageId()),
		})
		setPlacing(false)
	}
	return (
		<>
			<div className="pin-tools">
				<button
					aria-pressed={placing}
					onClick={() => {
						session.view({ popup: undefined })

						setPlacing(!placing)
					}}
				>
					{placing ? 'Cancel placement' : '+ Comment'}
				</button>
			</div>
			<div className="pin-stage" onPointerDown={() => session.view({ popup: undefined })}>
				<Tldraw
					licenseKey={TLDRAW_LICENSE_KEY}
					autoFocus={false}
					hideUi
					onMount={(ed) => {
						ed.createShape({
							type: 'geo',
							id: shapeId,
							x: 48,
							y: 87,
							props: {
								w: 172,
								h: 84,
								geo: 'rectangle',
								fill: 'semi',
								color: 'violet',
								dash: 'solid',
								font: 'sans',
								richText: toRichText('Worker'),
							},
						})
						ed.updateInstanceState({ isGridMode: true })
						setEditor(ed)
						return ed.store.listen(
							({ changes }) => {
								for (const row of Object.values(changes.removed))
									if (row.typeName === 'shape')
										session.dispatch({
											type: 'Deleted',
											shapeId: row.id,
											now: new Date().toISOString(),
										})
							},
							{ scope: 'document' }
						)
					}}
				/>
				{editor && <Layer reveal={reveal} session={session} editor={editor} />}
				{placing && (
					<div className="pin-placement" onPointerDown={place}>
						Tap a shape or empty space
					</div>
				)}
			</div>
		</>
	)
}
function Still({ session }: { session: Session }) {
	const m = session.snapshot()
	const t = Object.values(m.conversations)[0]
	const canvas = React.useRef<HTMLDivElement>(null)
	const [width, setWidth] = React.useState(340)
	React.useLayoutEffect(() => {
		const observer = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width))
		observer.observe(canvas.current!)
		return () => observer.disconnect()
	}, [])
	const p = t.anchor.point
	return (
		<div ref={canvas} className="pin-stage pin-still">
			<fieldset disabled>
				<div className="pin-worker">Worker</div>
				{t.status === 'open' && (
					<Pin
						session={session}
						t={t}
						w={width}
						h={430}
						x={p.x + (t.anchor.kind === 'shape' ? 48 : 0)}
						y={p.y + (t.anchor.kind === 'shape' ? 87 : 0)}
						expand={() => {}}
					/>
				)}
			</fieldset>
		</div>
	)
}
function Feedback({ session }: { session: Session }) {
	const [note, setNote] = React.useState('')
	const [result, setResult] = React.useState('')
	const [fallback, setFallback] = React.useState('')
	async function copy() {
		const m = session.snapshot()
		const lines = Object.values(m.messages)
			.filter((x) => x.authorId === 'self')
			.map((x) => {
				const t = m.conversations[x.conversationId]
				const source = m.messages[t.sentMessageIds[0]]
				return [
					t.anchor.kind,
					source?.authorId === 'example' ? source.body : '',
					x.sentAt ? '' : '(draft)',
					x.body,
				]
					.filter(Boolean)
					.join(' · ')
			})
		const text = ['Canvas pins — UI feedback', note, ...lines].filter(Boolean).join('\n')
		if (!note.trim() && !lines.length) {
			setResult('Write a note or add a canvas comment first.')
			return
		}
		try {
			await navigator.clipboard.writeText(text)
			setResult('Copied. Paste into chat.')
			setFallback('')
		} catch {
			setFallback(text)
			setResult('Select and copy this text.')
		}
	}
	return (
		<div className="pin-feedback">
			<label>
				UI feedback
				<div className="cc-panel">
					<TextInput
						multiline
						value={note}
						onEdit={(value) => {
							setNote(value)
							setResult('')
							setFallback('')
						}}
						placeholder="What would you change?"
					/>
				</div>
			</label>
			<button onClick={copy}>Copy feedback</button> <small role="status">{result}</small>
			{fallback && <textarea readOnly onFocus={(e) => e.target.select()} value={fallback} />}
		</div>
	)
}
function Example({ id, label }: { id: string; label: string }) {
	const live = id === 'live'
	const [session, reset] = React.useState(() => sample(id))
	const [version, bump] = React.useReducer((n) => n + 1, 0)
	const side = React.useRef<HTMLElement | null>(null)
	const split = live || id === 'sidebar'
	const model = React.useSyncExternalStore(session.subscribe, session.snapshot)
	return (
		<GallerySection
			title={label}
			description={
				live
					? 'Drag Worker to move its pin. Open a pin or choose + Comment to place one. Copy feedback includes your note, comments and drafts. Paste it into chat before resetting or leaving.'
					: id === 'resolved'
						? 'Resolving hides the pin and keeps the thread in the inbox.'
						: undefined
			}
		>
			<div className={split ? 'cc-example pin-split' : 'cc-example'}>
				<div className="cc-example-context">
					<span>
						Example drawing · <span className="cc-filename">{model.drawing.vaultPath}</span>
					</span>
					{live && (
						<button
							onClick={() => {
								reset(sample(id))
								bump()
							}}
						>
							Reset example
						</button>
					)}
				</div>
				<div className="cc-example-pair">
					<div className="cc-example-source">
						<header>State · JSON</header>
						<pre tabIndex={0}>{JSON.stringify(model, null, 2)}</pre>
					</div>
					<div className="cc-example-result">
						<header>Canvas</header>
						{live ? (
							<Playground
								reveal={() => side.current?.scrollIntoView({ block: 'nearest' })}
								key={version}
								session={session}
							/>
						) : (
							<Still session={session} />
						)}
					</div>
					{split && (
						<aside
							className="cc-example-result pin-sidebar"
							ref={(el) => {
								side.current = el
								if (el) el.inert = !live
							}}
						>
							<header>Sidebar</header>
							<Sidebar state={session} />
						</aside>
					)}
				</div>
				{live && <Feedback session={session} />}
			</div>
		</GallerySection>
	)
}
export default function CanvasPinsGallery() {
	return (
		<>
			<Example id="live" label="Pin playground" />
			{scenes.map(([id, label]) => (
				<Example key={id} id={id} label={label} />
			))}
		</>
	)
}
