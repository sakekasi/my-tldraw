import * as React from 'react'
import { AnnotationPin } from './AnnotationControls'
import './passage-highlight.css'

type Passage = { start: number; end: number }
export type Box = { left: number; top: number; width: number; height: number }
type Props = {
	children: React.ReactNode
	ranges: Passage[]
	active: number | null
	pins?: boolean
	onSelectRange?: (range: Passage) => void
	overlay?: (boxes: Box[]) => React.ReactNode
}

// Offsets refer to the concatenated text nodes inside the message only.
export function passageMeasurer(root: HTMLElement) {
	const rect = root.getBoundingClientRect()
	const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT)
	const nodes: { node: Node; offset: number }[] = []
	let offset = 0
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		nodes.push({ node, offset })
		offset += node.textContent?.length ?? 0
	}
	return ({ start, end }: Passage) => {
		if (start < 0 || end > offset || start >= end) return []
		// Measure each text fragment once. A range spanning inline elements
		// also returns the element boxes, which would tint some words twice.
		return nodes
			.flatMap(({ node, offset }) => {
				const from = Math.max(0, start - offset)
				const to = Math.min(node.textContent?.length ?? 0, end - offset)
				if (from >= to) return []
				const range = root.ownerDocument.createRange()
				range.setStart(node, from)
				range.setEnd(node, to)
				return Array.from(range.getClientRects())
			})
			.filter((r) => r.width > 0)
			.map((r) => ({
				left: r.left - rect.left,
				top: r.top - rect.top,
				width: r.width,
				height: r.height,
			}))
	}
}
export function capturePassage(
	el: HTMLElement,
	onSelectRange?: (range: Passage, quote: string) => void
) {
	const selection = el.ownerDocument.getSelection()
	if (!onSelectRange || !selection?.rangeCount || selection.isCollapsed) return
	const range = selection.getRangeAt(0)
	if (!el.contains(range.commonAncestorContainer) || !range.toString().trim()) return
	const before = range.cloneRange()
	before.selectNodeContents(el)
	before.setEnd(range.startContainer, range.startOffset)
	const start = before.toString().length
	onSelectRange({ start, end: start + range.toString().length }, range.toString())
	selection.removeAllRanges()
}
export function PassageHighlight({
	children,
	ranges,
	active,
	pins,
	onSelectRange,
	overlay,
}: Props) {
	const root = React.useRef<HTMLDivElement>(null)
	const [boxes, setBoxes] = React.useState<Box[][]>([])
	React.useLayoutEffect(() => {
		const el = root.current!
		const update = () => setBoxes(ranges.map(passageMeasurer(el)))
		update()
		const observer = new ResizeObserver(update)
		observer.observe(el)
		el.addEventListener('scroll', update, true)
		return () => {
			observer.disconnect()
			el.removeEventListener('scroll', update, true)
		}
	}, [children, ranges])
	function capture() {
		capturePassage(root.current!, onSelectRange)
	}
	return (
		<div className="passage-highlight" data-pins={pins}>
			<div
				ref={root}
				className="passage-text"
				onMouseUp={capture}
				onKeyUp={(e) => {
					if (e.key === 'Shift') capture()
				}}
			>
				{children}
			</div>
			{active !== null &&
				boxes.map((parts, i) =>
					parts.map((box, j) => (
						<span
							aria-hidden="true"
							className="passage-tint"
							data-active={active === i}
							key={i + '-' + j}
							style={box}
						/>
					))
				)}
			{overlay?.(boxes[0] ?? [])}
			{pins &&
				ranges.map((_, i) => {
					const end = boxes[i]?.at(-1)
					return (
						<AnnotationPin
							key={i}
							number={i + 1}
							disabled
							selected={active === i}
							style={
								end
									? {
											left: Math.min(end.left + end.width, root.current!.clientWidth - 28),
											top: end.top - 26,
										}
									: { visibility: 'hidden' }
							}
						/>
					)
				})}
		</div>
	)
}
