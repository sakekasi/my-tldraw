import * as React from 'react'
import { OverflowButton } from '../components/atoms/Button'
import { Icon } from '../components/atoms/Icon'
import { AnnotationCard } from './AnnotationControls'
import './annotation-strip.css'
import type { Annotation } from './model'

type Props = {
	annotations: readonly Pick<Annotation, 'id' | 'quote' | 'comment'>[]
	selected: string | null
	onRemove?: (id: string | null) => void
	onSelect?: (id: string) => void
}
export function AnnotationStrip({ annotations, selected, onSelect, onRemove }: Props) {
	const row = React.useRef<HTMLDivElement>(null)
	const [limit, setLimit] = React.useState(4)
	React.useLayoutEffect(() => {
		const el = row.current!
		const observer = new ResizeObserver(([entry]) => {
			// Reserve the trigger and its gap, then fit up to four readable cards.
			setLimit(Math.max(1, Math.min(4, Math.floor((entry.contentRect.width - 40) / 152))))
		})
		observer.observe(el)
		return () => observer.disconnect()
	}, [])
	const visible = annotations.slice(0, limit)
	const hidden = annotations.length - visible.length
	return (
		<div
			ref={row}
			className="annotation-strip"
			role="group"
			aria-label="Draft annotations"
			data-static={!onSelect}
		>
			{visible.map(({ id, quote, comment }, i) => (
				<AnnotationCard
					key={id}
					onDetach={onRemove ? () => onRemove(id) : undefined}
					quote={quote}
					comment={comment}
					disabled={!onSelect}
					selected={selected === id}
					onClick={() => onSelect?.(id)}
					onKeyDown={(e) => {
						const index = (
							{
								ArrowLeft: i - 1,
								ArrowRight: i + 1,
								Home: 0,
								End: visible.length - 1,
							} as Record<string, number>
						)[e.key]
						if (index === undefined) return
						e.preventDefault()
						if (index < 0 || index >= visible.length) return
						const button =
							row.current?.querySelectorAll<HTMLButtonElement>('button.annotation-card')[index]
						button?.focus()
					}}
				/>
			))}
			{annotations.length > 0 && (
				<AnnotationMenu
					annotations={annotations}
					hidden={hidden}
					onSelect={onSelect}
					onRemove={onRemove}
				/>
			)}
		</div>
	)
}

function AnnotationMenu({
	annotations,
	hidden,
	onSelect,
	onRemove,
}: Omit<Props, 'selected'> & { hidden: number }) {
	const id = React.useId()
	const trigger = React.useRef<HTMLButtonElement>(null)
	const menu = React.useRef<HTMLDivElement>(null)
	React.useLayoutEffect(() => {
		const button = trigger.current!,
			panel = menu.current!
		button.setAttribute('popovertarget', id)
		const win = button.ownerDocument.defaultView!
		function place() {
			if (!panel.matches(':popover-open')) return
			const r = button.getBoundingClientRect()
			const above = r.top > win.innerHeight - r.bottom
			panel.style.maxHeight = Math.max(60, (above ? r.top : win.innerHeight - r.bottom) - 16) + 'px'
			panel.style.left =
				Math.max(8, Math.min(win.innerWidth - 8, r.right) - panel.offsetWidth) + 'px'
			panel.style.top = (above ? r.top - panel.offsetHeight - 5 : r.bottom + 5) + 'px'
		}
		const resize = new ResizeObserver(place)
		resize.observe(panel)
		resize.observe(button)
		win.addEventListener('scroll', place, true)
		win.addEventListener('resize', place)
		return () => {
			resize.disconnect()
			win.removeEventListener('scroll', place, true)
			win.removeEventListener('resize', place)
		}
	}, [id])
	function close() {
		menu.current?.hidePopover()
	}
	return (
		<>
			<OverflowButton
				ref={trigger}
				label="Manage annotations"
				hiddenCount={hidden}
				aria-haspopup="dialog"
				disabled={!onSelect}
				data-annotation-action=""
			/>
			<div
				className="annotation-menu"
				ref={menu}
				id={id}
				role="dialog"
				aria-label="Annotations"
				popover="auto"
			>
				<div className="annotation-list">
					{annotations.map(({ id, quote, comment }, i) => (
						<div
							key={id}
							onDetach={onRemove ? () => onRemove(id) : undefined}
							className="annotation-entry"
						>
							<span>{i + 1}.</span>
							<div>
								<span>Selected text:</span>
								<div>{quote}</div>
								{comment.trim() && <div className="annotation-note">{comment}</div>}
							</div>
							<button
								type="button"
								aria-label={'Edit annotation ' + (i + 1)}
								onClick={() => {
									close()
									onSelect?.(id)
								}}
							>
								<Icon path="M15 5l4 4M4 20l5-1L21 7a3 3 0 0 0-4-4L5 15Z" />
							</button>
							{onRemove && (
								<button
									type="button"
									aria-label={'Remove annotation ' + (i + 1)}
									onClick={() => {
										close()
										onRemove(id)
									}}
								>
									<Icon path="M3 6h18M9 6V3h6v3M5 6l1 14h12l1-14M10 10v6m4-6v6" />
								</button>
							)}
						</div>
					))}
				</div>
				{onRemove && (
					<button
						type="button"
						className="annotation-clear"
						onClick={() => {
							close()
							onRemove(null)
						}}
					>
						Remove all
					</button>
				)}
			</div>
		</>
	)
}
