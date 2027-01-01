import * as React from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../components/atoms/Icon'
import { Conversation, Session, title } from './model'
import { Detail, StatusButton } from './Sidebar'

import { Editor, useQuickReactor, useValue } from 'tldraw'
import { PinOverlayUtil, pinsOnPage, togglePin } from './PinOverlay'
import { position } from './position'

type Coordinates = { x: number; y: number; w: number; h: number }
export function LivePins({
	editor,
	session,
	expand,
}: {
	editor: Editor
	session: Session
	expand: (id: string) => void
}) {
	const m = React.useSyncExternalStore(session.subscribe, session.snapshot)
	const util = editor.overlays.getOverlayUtil<PinOverlayUtil>(PinOverlayUtil.type)
	const pins = useValue('visible pins', () => pinsOnPage(editor, m), [editor, m])
	const hovered = useValue(
		'hovered pin',
		() =>
			editor.getInstanceState().isCoarsePointer ? null : editor.overlays.getHoveredOverlayId(),
		[editor]
	)
	React.useLayoutEffect(() => {
		const container = editor.getContainer()
		const updateColors = () => {
			const css = getComputedStyle(container)
			util.source.set({
				session,
				model: session.snapshot(),
				accent: css.getPropertyValue('--interactive-accent').trim() || '#875aff',
				border: css.getPropertyValue('--background-primary').trim() || '#fff',
			})
		}
		updateColors()
		const unsubscribe = session.subscribe(() => {
			const source = util.source.get()
			if (source) util.source.set({ ...source, model: session.snapshot() })
		})
		const observer = new MutationObserver(updateColors)
		observer.observe(container.ownerDocument.body, {
			attributes: true,
			attributeFilter: ['class', 'style'],
		})
		return () => {
			observer.disconnect()
			unsubscribe()
			util.source.set(null)
			util.focused.set(undefined)
		}
	}, [editor, session, util])
	return (
		<>
			{pins.map((t) => (
				<Pin
					key={t.id}
					t={t}
					session={session}
					editor={editor}
					hovered={hovered === 'conversation_pin:' + t.id}
					expand={() => expand(t.id)}
				/>
			))}
		</>
	)
}

export function Pin({
	session,
	t,
	expand,
	...source
}: { session: Session; t: Conversation; expand: () => void } & (
	Coordinates | { editor: Editor; hovered: boolean }
)) {
	const editor = 'editor' in source ? source.editor : undefined
	const button = React.useRef<HTMLButtonElement>(null)
	const hint = React.useRef<HTMLDivElement>(null)
	const popup = React.useRef<HTMLDivElement>(null)
	const m = session.snapshot()
	const selected = m.ui.popup === t.id
	const hover =
		('editor' in source ? source.hovered : m.ui.hoveredConversationId === t.id) && !m.ui.popup
	// Only HTML previews and the open dialog need viewport coordinates.
	useQuickReactor(
		'pin preview and dialog',
		() => {
			const pin = button.current
			if (!pin) return
			let coords: Coordinates
			if ('editor' in source) {
				if (!hint.current && !popup.current) return
				const point = position(source.editor, t)
				if (!point) return
				const { x, y } = source.editor.pageToViewport(point)
				const { w, h } = source.editor.getViewportScreenBounds()
				coords = { x, y, w, h }
			} else coords = source
			const { x, y, w, h } = coords
			if (!editor) pin.style.translate = x + 'px ' + y + 'px'
			if (hint.current) {
				hint.current.style.translate =
					Math.max(6, Math.min(x - 14, w - 230)) + 'px ' + (y < 90 ? y + 8 : y - 83) + 'px'
			}
			if (popup.current) {
				popup.current.style.translate =
					Math.max(4, Math.min(x + 18, w - 308)) +
					'px ' +
					`max(4px, min(${y + 8}px, calc(${h - 10}px - 100%)))`
			}
		},
		[editor, t, selected, hover, 'editor' in source ? null : source]
	)
	const close = () => session.view({ popup: undefined, hoveredConversationId: undefined })
	const label = title(m, t)
	const dialog = selected && (
		<PinPopover session={session} t={t} expand={expand} close={close} popup={popup} />
	)
	return (
		<>
			<button
				className={editor ? 'cc-pin-key' : 'cc-pin'}
				aria-label={label}
				aria-expanded={selected}
				data-hover={hover}
				ref={button}
				onFocus={() =>
					editor?.overlays.getOverlayUtil<PinOverlayUtil>(PinOverlayUtil.type).focused.set(t.id)
				}
				onBlur={() =>
					editor?.overlays
						.getOverlayUtil<PinOverlayUtil>(PinOverlayUtil.type)
						.focused.set(undefined)
				}
				onClick={() => togglePin(session, t.id)}
			/>
			{hover && (
				<div className="cc-pin-hint" ref={hint}>
					{label}
				</div>
			)}
			{/* The canvas stacking context sits below the style panel. Keep viewport coordinates. */}
			{editor && dialog ? createPortal(dialog, editor.getContainer()) : dialog}
		</>
	)
}

export function PinPopover({
	session,
	t,
	expand,
	close,
	popup,
}: {
	session: Session
	t: Conversation
	expand: () => void
	close: () => void
	popup?: React.Ref<HTMLDivElement>
}) {
	const label = title(session.snapshot(), t)
	return (
		<div
			className="cc-panel cc-popup"
			role="dialog"
			aria-label={label}
			ref={popup}
			onPointerDown={(e) => e.stopPropagation()}
			onWheel={(e) => e.stopPropagation()}
			onKeyDown={(e) => {
				e.stopPropagation()
				if (e.key === 'Escape') close()
			}}
		>
			<div className="cc-heading">
				<button aria-label="Open in sidebar" title="Open in sidebar" onClick={expand}>
					<svg
						width="17"
						height="17"
						viewBox="0 0 24 24"
						stroke="currentColor"
						strokeWidth="2"
						fill="none"
					>
						<path d="M4 10V4h6m4 16h6v-6M4 4l16 16" />
					</svg>
				</button>
				<strong title={label}>{t.sentMessageIds.length ? label : 'New comment'}</strong>
				{!!t.sentMessageIds.length && <StatusButton state={session} t={t} />}
				<button aria-label="Close" onClick={close}>
					<Icon path="M5 5l14 14M19 5 5 19" />
				</button>
			</div>
			<Detail key={t.id} state={session} t={t} />
		</div>
	)
}
