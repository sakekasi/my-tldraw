import * as React from 'react'
import { AnchoredEditor } from './AnchoredAnnotationEditor'
import { AnnotationPin } from './AnnotationControls'
import { MarkdownBody } from './MarkdownMessage'
import { capturePassage, passageMeasurer, type Box } from './PassageHighlight'
import './annotated-message.css'
import { locate } from './locatePassage'
import type { Annotation } from './model'
import { visitDuration } from './passageVisit'

type Item = Pick<Annotation, 'id' | 'range' | 'quote' | 'comment'> & Partial<Annotation>
type Props = {
	body: string
	revision?: number
	compact?: boolean
	numberFor?: (id: string) => number
	highlight?: Item
	visitKey?: number
	annotations: readonly Item[]
	draft: Item | null
	onEdit?: (item: Item | null) => void
	onSave?: (item: Item) => void
}
const Body = React.memo(MarkdownBody)
const topSpace = 86
type Position = { parts: Box[]; pin?: { top: number; left: number } }
function layout(root: HTMLElement, items: readonly Item[], revision: number) {
	const measure = passageMeasurer(root)
	const positions = new Map<string, Position>()
	for (const item of items) {
		const start =
			item.sourceRevision === undefined
				? item.range.start
				: locate(item, root.textContent ?? '', revision)
		if (start === undefined) continue
		const parts = measure({ start, end: start + item.quote.length })
		const end = parts.at(-1)
		if (!end) continue
		const pin = { top: end.top - 27, left: Math.min(root.clientWidth - 29, end.left + end.width) }
		// Keep pins with coincident endpoints independently clickable.
		while (
			Array.from(positions.values()).some(
				({ pin: p }) => p && Math.abs(p.left - pin.left) < 31 && Math.abs(p.top - pin.top) < 30
			)
		) {
			if (pin.left >= 32) pin.left -= 32
			else {
				pin.left = root.clientWidth - 29
				pin.top += 32
			}
		}
		positions.set(item.id, { parts, pin })
	}
	return positions
}
export function AnnotatedMessage({
	revision = 0,
	compact = false,
	body,
	annotations,
	draft,
	onEdit,
	onSave,
	numberFor,
	highlight,
	visitKey,
}: Props) {
	const ref = React.useRef<HTMLDivElement>(null)
	const [positions, setPositions] = React.useState(new Map<string, Position>())
	const [hover, setHover] = React.useState<string | null>(null)
	const added = draft && !annotations.some((a) => a.id === draft.id) ? draft : null
	const items = React.useMemo(
		() => (added ? [...annotations, added] : annotations),
		[annotations, added?.id, added?.range]
	)
	React.useLayoutEffect(() => {
		const el = ref.current!
		if (!items.length && !highlight) return
		const update = () =>
			setPositions(layout(el, highlight ? [...items, highlight] : items, revision))
		update()
		const resize = new ResizeObserver(update)
		resize.observe(el)
		el.addEventListener('scroll', update, true)
		return () => {
			resize.disconnect()
			el.removeEventListener('scroll', update, true)
		}
	}, [items, body, highlight, revision])
	React.useEffect(() => {
		const root = ref.current?.parentElement
		if (!root || !draft || !onEdit) return
		const doc = root.ownerDocument
		function dismiss(event: PointerEvent) {
			const target = event.target as Element
			if (target.closest('[data-annotation-action]')) return
			if (root?.contains(target) && target.closest('.anchored-editor, .annotation-pin')) return
			onEdit?.(null)
		}
		doc.addEventListener('pointerdown', dismiss, true)
		return () => doc.removeEventListener('pointerdown', dismiss, true)
	}, [draft?.id, onEdit])
	function capture() {
		if (onEdit)
			capturePassage(ref.current!, (range, quote) =>
				onEdit({
					id: crypto.randomUUID(),
					range,
					quote,
					comment: '',
					sourceRevision: revision,
					prefix: ref.current!.textContent?.slice(Math.max(0, range.start - 32), range.start),
					suffix: ref.current!.textContent?.slice(range.end, range.end + 32),
				})
			)
	}
	return (
		<div
			className="annotation-stage annotated-message"
			style={compact ? { paddingBlock: 0 } : { paddingTop: topSpace }}
		>
			<div className="passage-highlight">
				<div
					ref={ref}
					className="passage-text"
					onMouseUp={capture}
					onKeyUp={(e) => {
						if (e.key === 'Shift') capture()
					}}
				>
					<Body body={body} />
				</div>
				{highlight &&
					positions
						.get(highlight.id)
						?.parts.map((box, i) => <PassageFlash key={i} box={box} visitKey={visitKey} />)}
				{items.map((a, i) => (
					<AnnotationOverlay
						key={a.id}
						annotation={a}
						number={numberFor?.(a.id) ?? i + 1}
						position={positions.get(a.id)}
						active={draft?.id === a.id ? draft : null}
						hovered={hover === a.id}
						hover={setHover}
						onEdit={onEdit}
						onSave={onSave}
					/>
				))}
			</div>
		</div>
	)
}
function AnnotationOverlay({
	annotation,
	number,
	position,
	active,
	hovered,
	hover,
	onEdit,
	onSave,
}: Pick<Props, 'onEdit' | 'onSave'> & {
	annotation: Item
	number: number
	position?: Position
	active: Item | null
	hovered: boolean
	hover: (id: string | null) => void
}) {
	const parts = position?.parts ?? []
	return (
		<>
			{(active || hovered) &&
				parts.map((box, j) => (
					<span
						key={j}
						aria-hidden="true"
						className="passage-tint"
						data-active={!!active}
						style={box}
					/>
				))}
			<AnnotationPin
				number={number}
				title={annotation.comment || annotation.quote}
				selected={!!active}
				disabled={!onEdit}
				style={position?.pin ?? { visibility: 'hidden' }}
				onMouseEnter={() => hover(annotation.id)}
				onMouseLeave={() => hover(null)}
				onFocus={() => hover(annotation.id)}
				onBlur={() => hover(null)}
				onClick={() => onEdit?.(active ? null : annotation)}
			/>
			{active && (
				<AnchoredEditor
					parts={parts}
					top={topSpace}
					pinTop={position?.pin?.top}
					value={active.comment}
					autoFocus={!!onEdit}
					onChange={onEdit ? (comment) => onEdit({ ...active, comment }) : undefined}
					onCancel={() => onEdit?.(null)}
					onConfirm={onSave ? (comment) => onSave({ ...active, comment }) : undefined}
				/>
			)}
		</>
	)
}

export function PassageFlash({ box, visitKey }: { box: Box; visitKey?: number }) {
	return (
		<span
			key={visitKey}
			aria-hidden="true"
			className="passage-tint"
			data-active="true"
			data-visit={visitKey}
			style={visitKey === undefined ? box : { ...box, animationDuration: visitDuration + 'ms' }}
		/>
	)
}
