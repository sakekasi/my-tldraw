import * as React from 'react'
import { Icon } from '../components/atoms/Icon'
import { Conversation, Session, title } from './model'
import { Detail, StatusButton } from './Sidebar'

export function Pin({
	session,
	t,
	x,
	y,
	w,
	h,
	expand,
}: {
	session: Session
	t: Conversation
	x: number
	y: number
	w: number
	h: number
	expand: () => void
}) {
	const m = session.snapshot()
	const selected = m.ui.popup === t.id
	const hover = m.ui.hoveredConversationId === t.id && !m.ui.popup
	const close = () => session.view({ popup: undefined, hoveredConversationId: undefined })
	const label = title(m, t)
	return (
		<>
			<button
				className="cc-pin"
				aria-label={label}
				aria-expanded={selected}
				data-hover={hover}
				style={{ left: x, top: y }}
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
				<div
					className="cc-pin-hint"
					style={{ left: Math.max(6, Math.min(x - 14, w - 230)), top: y < 90 ? y + 8 : y - 83 }}
				>
					{label}
				</div>
			)}
			{selected && (
				<div
					className="cc-panel cc-popup"
					role="dialog"
					aria-label={label}
					style={{
						left: Math.max(4, Math.min(x + 18, w - 308)),
						top: Math.max(4, Math.min(y + 8, h - 310)),
					}}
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
