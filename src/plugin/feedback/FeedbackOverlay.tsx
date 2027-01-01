import * as React from 'react'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Notice } from 'obsidian'
import { BoxModel } from 'tldraw'
import { beginCapture, CaptureContext, finishCapture, PendingCapture } from './snapshot'
import { SketchyBadge, SketchyFilters, seedFromId } from './SketchyBadge'
import { FeedbackStore } from './store'
import { EditorRegistry, lassoBounds, pageBoxToScreen, rectToBox } from './targets'
import { FeedbackComment } from './types'

type Point = { x: number; y: number }

/** Below this size (in px) a gesture counts as a click on whatever is under the pointer. */
const CLICK_SLOP = 6

export interface FeedbackOverlayProps {
	ctx: CaptureContext
	store: FeedbackStore
	active: boolean
	onActiveChange: (active: boolean) => void
}

/**
 * Full-window layer for leaving feedback comments. While active, drag to lasso anything (canvas
 * or UI chrome) or click a single element, type a comment, and it's saved with a snapshot.
 * Badges show existing comments at their anchors.
 */
export function FeedbackOverlay({ ctx, store, active, onActiveChange }: FeedbackOverlayProps) {
	const rootRef = useRef<HTMLDivElement>(null)
	const [lasso, setLasso] = useState<Point[]>([])
	const [pending, setPending] = useState<PendingCapture>()
	const [capturing, setCapturing] = useState(false)
	const [showResolved, setShowResolved] = useState(false)
	const comments = useComments(store)

	const reset = useCallback(() => {
		setLasso([])
		setPending(undefined)
	}, [])

	useEffect(() => {
		if (!active) reset()
	}, [active, reset])

	useEffect(() => {
		if (!active) return
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== 'Escape') return
			e.stopPropagation()
			if (pending || lasso.length > 0) return reset()
			onActiveChange(false)
		}
		window.addEventListener('keydown', onKey, true)
		return () => window.removeEventListener('keydown', onKey, true)
	}, [active, pending, lasso.length, reset, onActiveChange])

	const onPointerDown = (e: React.PointerEvent) => {
		if (pending || e.button !== 0) return
		try {
			e.currentTarget.setPointerCapture(e.pointerId)
		} catch {
			// Synthetic or already-released pointers can't be captured; moves still arrive on the surface.
		}
		setLasso([{ x: e.clientX, y: e.clientY }])
	}

	const onPointerMove = (e: React.PointerEvent) => {
		if (pending || lasso.length === 0) return
		setLasso((prev) => [...prev, { x: e.clientX, y: e.clientY }])
	}

	const onPointerUp = async () => {
		if (pending || lasso.length === 0 || !rootRef.current) return
		const root = rootRef.current
		const drawn = lassoBounds(lasso)
		const isClick = drawn.w < CLICK_SLOP && drawn.h < CLICK_SLOP
		const box = isClick ? clickBox(root, lasso[0]) : drawn
		const points = isClick ? boxOutline(box) : lasso
		setLasso(points)
		setCapturing(true)
		// Let the final lasso paint (and the banner hide) before the window is captured.
		await nextFrame()
		await nextFrame()
		try {
			setPending(await beginCapture(ctx, points, box, root))
		} finally {
			setCapturing(false)
		}
	}

	const onSubmit = async (text: string) => {
		if (!pending) return
		await store.add(finishCapture(ctx, pending, text), pending.attachments)
		reset()
	}

	// Open comments stay marked even outside feedback mode; resolved ones only show on request.
	const visibleComments = comments.filter(
		(c) => c.status === 'open' || (active && showResolved)
	)

	return (
		<div className="ptl-feedback-root" ref={rootRef} data-active={active}>
			<SketchyFilters />
			{active && (
				<div
					className="ptl-feedback-surface"
					onPointerDown={onPointerDown}
					onPointerMove={onPointerMove}
					onPointerUp={() => void onPointerUp()}
				>
					{lasso.length > 1 && (
						<svg className="ptl-feedback-lasso">
							<path d={lassoPath(lasso, pending !== undefined || capturing)} />
						</svg>
					)}
				</div>
			)}
			{active && !capturing && (
				<FeedbackBanner
					openCount={comments.filter((c) => c.status === 'open').length}
					showResolved={showResolved}
					onShowResolvedChange={setShowResolved}
					onExit={() => onActiveChange(false)}
				/>
			)}
			{!capturing &&
				visibleComments.map((comment, i) => (
					<FeedbackBadge key={comment.id} comment={comment} index={i + 1} registry={ctx.registry} />
				))}
			{pending && <CommentPopover pending={pending} onSubmit={onSubmit} onCancel={reset} />}
		</div>
	)
}

function useComments(store: FeedbackStore) {
	const subscribe = useCallback((onChange: () => void) => store.subscribe(onChange), [store])
	return useSyncExternalStore(subscribe, () => store.list())
}

function FeedbackBanner({
	openCount,
	showResolved,
	onShowResolvedChange,
	onExit,
}: {
	openCount: number
	showResolved: boolean
	onShowResolvedChange: (value: boolean) => void
	onExit: () => void
}) {
	return (
		<div className="ptl-feedback-banner" onPointerDown={(e) => e.stopPropagation()}>
			<span className="ptl-feedback-banner-title">Feedback</span>
			<span>Drag to circle, or click an element</span>
			<span className="ptl-feedback-banner-count">{openCount} open</span>
			<label>
				<input
					type="checkbox"
					checked={showResolved}
					onChange={(e) => onShowResolvedChange(e.currentTarget.checked)}
				/>
				Show resolved
			</label>
			<button onClick={startClaude}>Start Claude</button>
			<button onClick={onExit}>Done (Esc)</button>
		</div>
	)
}

// Claude's deep links refuse a prompt that starts with "/", so point at the command file instead.
const CLAUDE_PROMPT =
	'Follow .claude/commands/feedback.md: wait for my feedback comments and address them; spin off side chats to handle bigger aspects of comments.'

/** Opens a new Claude Code session in the plugin's source checkout, prefilled with the triage prompt. */
function startClaude() {
	const repoPath = typeof FEEDBACK_REPO_PATH === 'undefined' ? '' : FEEDBACK_REPO_PATH
	if (!repoPath) {
		void navigator.clipboard.writeText(CLAUDE_PROMPT)
		new Notice('Copied the feedback prompt. Paste it into a Claude Code session in the plugin repo.')
		return
	}
	const params = new URLSearchParams({ q: CLAUDE_PROMPT, folder: repoPath })
	window.open(`claude://code/new?${params}`)
}

function CommentPopover({
	pending,
	onSubmit,
	onCancel,
}: {
	pending: PendingCapture
	onSubmit: (text: string) => Promise<void>
	onCancel: () => void
}) {
	const [text, setText] = useState('')
	const [saving, setSaving] = useState(false)
	const position = popoverPosition(pending.screenBox)
	const target =
		pending.anchor.kind === 'canvas'
			? `${pending.anchor.shapeIds.length} shape${pending.anchor.shapeIds.length === 1 ? '' : 's'} on canvas`
			: [pending.anchor.componentName, pending.anchor.selector.split(' > ').pop()]
					.filter(Boolean)
					.join(' › ')

	const submit = async () => {
		if (text.trim() === '' || saving) return
		setSaving(true)
		try {
			await onSubmit(text.trim())
		} finally {
			setSaving(false)
		}
	}

	// Obsidian's hotkey handler swallows ⌘↩ before React's listener runs, so catch it first.
	const textareaRef = useRef<HTMLTextAreaElement>(null)
	const submitRef = useRef(submit)
	submitRef.current = submit
	useEffect(() => {
		const textarea = textareaRef.current
		if (!textarea) return
		const win = textarea.ownerDocument.defaultView ?? window
		const onKey = (e: KeyboardEvent) => {
			if (e.target !== textarea) return
			if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return
			e.preventDefault()
			e.stopPropagation()
			void submitRef.current()
		}
		win.addEventListener('keydown', onKey, true)
		return () => win.removeEventListener('keydown', onKey, true)
	}, [])

	return (
		<div
			className="ptl-feedback-popover"
			style={position}
			onPointerDown={(e) => e.stopPropagation()}
		>
			<div className="ptl-feedback-popover-target">{target}</div>
			<textarea
				ref={textareaRef}
				autoFocus
				value={text}
				placeholder="What should change?"
				onChange={(e) => setText(e.currentTarget.value)}
				onKeyDown={(e) => {
					e.stopPropagation()
					if (e.key === 'Escape') onCancel()
				}}
			/>
			<div className="ptl-feedback-popover-actions">
				<span className="ptl-feedback-hint">⌘↩ to send</span>
				<button onClick={onCancel}>Cancel</button>
				<button className="mod-cta" disabled={text.trim() === '' || saving} onClick={() => void submit()}>
					{saving ? 'Saving…' : 'Send to Claude'}
				</button>
			</div>
		</div>
	)
}

function FeedbackBadge({
	comment,
	index,
	registry,
}: {
	comment: FeedbackComment
	index: number
	registry: EditorRegistry
}) {
	const placement = useAnimationFrameValue(() => badgePlacement(comment, registry))
	const [open, setOpen] = useState(false)
	if (!placement) return null

	return (
		<div
			className="ptl-feedback-badge"
			data-status={comment.status}
			data-detached={placement.detached}
			style={{ left: placement.box.x + placement.box.w, top: placement.box.y }}
			onPointerDown={(e) => e.stopPropagation()}
		>
			<SketchyBadge
				variant="pencil"
				seed={seedFromId(comment.id)}
				resolved={comment.status === 'resolved'}
				label={comment.status === 'resolved' ? '✓' : String(index)}
				onClick={() => setOpen((o) => !o)}
				title={comment.text}
			/>
			{open && (
				<div className="ptl-feedback-badge-card">
					<div className="ptl-feedback-badge-text">{comment.text}</div>
					{comment.resolution && (
						<div className="ptl-feedback-badge-resolution">✓ {comment.resolution.note}</div>
					)}
					{placement.detached && <div className="ptl-feedback-hint">Original target is gone</div>}
					<div className="ptl-feedback-hint">{comment.id}</div>
				</div>
			)}
		</div>
	)
}

interface Placement {
	box: BoxModel
	detached: boolean
}

/** Where a badge goes now: on its shapes or element if they still exist, else its saved region. */
export function badgePlacement(
	comment: FeedbackComment,
	registry: EditorRegistry
): Placement | undefined {
	const anchor = comment.anchor
	if (anchor.kind === 'ui') {
		const element = document.querySelector(anchor.selector)
		return element
			? { box: rectToBox(element.getBoundingClientRect()), detached: false }
			: { box: anchor.screenBounds, detached: true }
	}
	const entry = registry.findByFilePath(anchor.filePath)
	if (!entry || entry.editor.getCurrentPageId() !== anchor.pageId) return undefined
	const { editor } = entry
	const bounds = anchor.shapeIds.flatMap((id) => editor.getShapePageBounds(id) ?? [])
	const detached = anchor.shapeIds.length > 0 && bounds.length === 0
	const pageBox = bounds.length > 0 ? unionBoxes(bounds) : anchor.pageBounds
	const box = pageBoxToScreen(editor, pageBox)
	const container = rectToBox(editor.getContainer().getBoundingClientRect())
	// Hide badges scrolled out of their canvas rather than drawing them over other panes.
	const visible = box.x + box.w >= container.x && box.x + box.w <= container.x + container.w
	return visible && box.y >= container.y && box.y <= container.y + container.h
		? { box, detached }
		: undefined
}

function unionBoxes(boxes: BoxModel[]): BoxModel {
	const x = Math.min(...boxes.map((b) => b.x))
	const y = Math.min(...boxes.map((b) => b.y))
	const right = Math.max(...boxes.map((b) => b.x + b.w))
	const bottom = Math.max(...boxes.map((b) => b.y + b.h))
	return { x, y, w: right - x, h: bottom - y }
}

/** Re-evaluates every frame while mounted; badges must follow the camera and layout changes. */
function useAnimationFrameValue<T>(compute: () => T): T {
	const [value, setValue] = useState(compute)
	const computeRef = useRef(compute)
	computeRef.current = compute
	useEffect(() => {
		let frame = 0
		const tick = () => {
			setValue((prev) => {
				const next = computeRef.current()
				return JSON.stringify(next) === JSON.stringify(prev) ? prev : next
			})
			frame = requestAnimationFrame(tick)
		}
		frame = requestAnimationFrame(tick)
		return () => cancelAnimationFrame(frame)
	}, [])
	return value
}

/** For a click: the element under the pointer (looking through the overlay), as a box. */
function clickBox(root: Element, point: Point): BoxModel {
	const under = root.ownerDocument
		.elementsFromPoint(point.x, point.y)
		.find((el) => !root.contains(el))
	const isCanvas = under?.closest('.tl-canvas') !== null
	// On the canvas the element is the whole canvas, so use a small box and let shape picking decide.
	if (!under || isCanvas) return { x: point.x - 2, y: point.y - 2, w: 4, h: 4 }
	return rectToBox(under.getBoundingClientRect())
}

function boxOutline(box: BoxModel): Point[] {
	return [
		{ x: box.x, y: box.y },
		{ x: box.x + box.w, y: box.y },
		{ x: box.x + box.w, y: box.y + box.h },
		{ x: box.x, y: box.y + box.h },
	]
}

function lassoPath(points: Point[], closed: boolean) {
	const [first, ...rest] = points
	return (
		`M${first.x},${first.y} ` + rest.map((p) => `L${p.x},${p.y}`).join(' ') + (closed ? ' Z' : '')
	)
}

function popoverPosition(box: BoxModel): React.CSSProperties {
	const width = 320
	const left = Math.min(Math.max(8, box.x), window.innerWidth - width - 8)
	const below = box.y + box.h + 8
	const fitsBelow = below + 180 < window.innerHeight
	return fitsBelow
		? { left, top: below, width }
		: { left, bottom: window.innerHeight - box.y + 8, width }
}

/** Waits for a paint. Falls back to a timeout because hidden windows pause animation frames. */
function nextFrame() {
	return new Promise<void>((resolve) => {
		const timer = setTimeout(resolve, 50)
		requestAnimationFrame(() => {
			clearTimeout(timer)
			resolve()
		})
	})
}
