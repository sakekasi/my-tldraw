import * as React from 'react'
import { Icon } from '../components/atoms/Icon'
import { Conversation, Session, title } from './model'
import { Detail, StatusButton } from './Sidebar'

import { Editor, useQuickReactor, useValue } from 'tldraw'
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
	const page = useValue('pin page', () => editor.getCurrentPageId(), [editor])
	if (!m.ui.visible) return null
	return (
		<>
			{Object.values(m.conversations)
				.filter((t) => t.status === 'open' && t.pageId === page && !t.detached)
				.map((t) => (
					<Pin key={t.id} t={t} session={session} editor={editor} expand={() => expand(t.id)} />
				))}
		</>
	)
}

export function Pin({
	session,
	t,
	expand,
	...source
}: { session: Session; t: Conversation; expand: () => void } & (Coordinates | { editor: Editor })) {
	const editor = 'editor' in source ? source.editor : undefined
	const button = React.useRef<HTMLButtonElement>(null)
	const hint = React.useRef<HTMLDivElement>(null)
	const popup = React.useRef<HTMLDivElement>(null)
	const m = session.snapshot()
	const selected = m.ui.popup === t.id
	const hover = m.ui.hoveredConversationId === t.id && !m.ui.popup
	// Match PaperBackground's synchronous camera updates. Only translate screen-space UI.
	useQuickReactor(
		'pin position',
		() => {
			const pin = button.current
			if (!pin) return
			let coords: Coordinates
			if ('editor' in source) {
				const point = position(source.editor, t)
				pin.style.display = point ? '' : 'none'
				if (!point) {
					if (popup.current) popup.current.style.display = 'none'
					if (hint.current) hint.current.style.display = 'none'
					return
				}
				const { x, y } = source.editor.pageToViewport(point)
				const { w, h } = source.editor.getViewportScreenBounds()
				coords = { x, y, w, h }
			} else coords = source
			const { x, y, w, h } = coords
			pin.style.translate = x + 'px ' + y + 'px'
			if (hint.current) {
				hint.current.style.display = ''
				hint.current.style.translate =
					Math.max(6, Math.min(x - 14, w - 230)) + 'px ' + (y < 90 ? y + 8 : y - 83) + 'px'
			}
			if (popup.current) {
				popup.current.style.display = ''
				popup.current.style.translate =
					Math.max(4, Math.min(x + 18, w - 308)) +
					'px ' +
					Math.max(4, Math.min(y + 8, h - 310)) +
					'px'
			}
		},
		[editor, t, selected, hover, 'editor' in source ? null : source]
	)
	const close = () => session.view({ popup: undefined, hoveredConversationId: undefined })
	const label = title(m, t)
	return (
		<>
			<button
				className="cc-pin"
				aria-label={label}
				aria-expanded={selected}
				data-hover={hover}
				ref={button}
				onPointerEnter={(e) => {
					if (e.pointerType === 'mouse') session.view({ hoveredConversationId: t.id })
				}}
				onPointerLeave={() => session.view({ hoveredConversationId: undefined })}
				onPointerDown={(e) => e.stopPropagation()}
				onClick={() =>
					selected ? close() : session.view({ popup: t.id, hoveredConversationId: undefined })
				}
			/>
			{hover && (
				<div className="cc-pin-hint" ref={hint}>
					{label}
				</div>
			)}
			{selected && (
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
						<strong>{t.sentMessageIds.length ? 'Conversation' : 'New comment'}</strong>
						{!!t.sentMessageIds.length && <StatusButton state={session} t={t} />}
						<button aria-label="Close" onClick={close}>
							<Icon path="M5 5l14 14M19 5 5 19" />
						</button>
					</div>
					<Detail state={session} t={t} />
				</div>
			)}
		</>
	)
}
