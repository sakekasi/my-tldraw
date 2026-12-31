import * as React from 'react'
import { AnnotationPin } from './AnnotationControls'
import { AnnotationEditor } from './AnnotationEditor'
import { PassageHighlight, type Box } from './PassageHighlight'
import './anchored-annotation-editor.css'

type RangeOffsets = { start: number; end: number }
type Props = React.ComponentProps<typeof AnnotationEditor> & {
	children: React.ReactNode
	range?: RangeOffsets
	open: boolean
	top?: number
	onSelectRange?: (range: RangeOffsets) => void
	onReopen?: () => void
}
export function AnchoredAnnotationEditor({
	children,
	range,
	open,
	top = 84,
	onSelectRange,
	onReopen,
	...editor
}: Props) {
	const ranges = React.useMemo(() => (range ? [range] : []), [range])
	const focus = React.useRef(false)

	return (
		<div className="annotation-stage" style={{ paddingTop: top }}>
			<PassageHighlight
				ranges={ranges}
				active={open ? 0 : null}
				onSelectRange={
					onSelectRange
						? (r) => {
								focus.current = true
								onSelectRange(r)
							}
						: undefined
				}
				overlay={(parts) => {
					const last = parts.at(-1)
					if (!range) return null
					if (!open)
						return (
							last && (
								<AnnotationPin
									number={1}
									selected={false}
									onClick={() => {
										focus.current = true
										onReopen?.()
									}}
									style={{
										left: 'min(calc(100% - 28px), ' + (last.left + last.width) + 'px)',
										top: last.top - 26,
									}}
								/>
							)
						)
					return (
						<AnchoredEditor
							key={range.start + '-' + range.end}
							parts={parts}
							top={top}
							{...editor}
							autoFocus={focus.current}
						/>
					)
				}}
			>
				{children}
			</PassageHighlight>
		</div>
	)
}

export function AnchoredEditor({
	parts,
	pinTop,
	top,
	...editor
}: React.ComponentProps<typeof AnnotationEditor> & { parts: Box[]; top: number; pinTop?: number }) {
	const first = parts[0],
		last = parts.at(-1)
	const [height, setHeight] = React.useState(44)
	const popover = React.useRef<HTMLDivElement>(null)
	React.useLayoutEffect(() => {
		const node = popover.current
		if (!node) return
		const frame = editor.autoFocus
			? requestAnimationFrame(() =>
					node.querySelector<HTMLElement>('.cm-content')?.focus({ preventScroll: true })
				)
			: undefined
		const observer = new ResizeObserver(() => setHeight(node.offsetHeight))
		observer.observe(node)
		return () => {
			observer.disconnect()
			if (frame !== undefined) cancelAnimationFrame(frame)
		}
	}, [editor.autoFocus])
	// Reserve space for the scaled pin even when the editor grows or flips below.
	const aboveEdge = first && Math.min(first.top, pinTop ?? first.top) - 10
	const above = first && top + aboveEdge >= height
	return (
		<div
			ref={popover}
			className="anchored-editor"
			data-placement={above ? 'above' : 'below'}
			style={
				first && last
					? {
							left: 'min(max(0px, 100% - 296px), ' + (first.left + 6) + 'px)',
							top: above
								? aboveEdge
								: Math.max(last.top + last.height, pinTop === undefined ? 0 : pinTop + 25) + 10,
							visibility: 'visible',
						}
					: { visibility: 'hidden' }
			}
		>
			<AnnotationEditor {...editor} />
		</div>
	)
}
