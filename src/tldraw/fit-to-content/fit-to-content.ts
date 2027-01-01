import DOMPurify from 'dompurify'
import {
	Editor,
	GeoShapeUtil,
	GeoShapeUtilDisplayValues,
	TLClickEventInfo,
	TLGeoShape,
	TLSelectionHandle,
	TLShapePartial,
	TLTextShape,
	TextShapeUtil,
	TextShapeUtilDisplayValues,
	Vec,
	getDisplayValues,
	renderHtmlFromRichTextForMeasurement,
} from 'tldraw'

/** The selection handle a double-click landed on, if it landed on one. */
function getClickedHandle(info: TLClickEventInfo): TLSelectionHandle | undefined {
	if (info.target !== 'selection') return undefined
	return info.handle
}

export type FitAxes = { horizontal: boolean; vertical: boolean }

/** Side handles fit width, top/bottom fit height, corners fit both (like Figma). */
export function getFitAxes(handle: TLSelectionHandle | undefined): FitAxes | undefined {
	if (!handle) return undefined
	if (handle === 'left' || handle === 'right') return { horizontal: true, vertical: false }
	if (handle === 'top' || handle === 'bottom') return { horizontal: false, vertical: true }
	return { horizontal: true, vertical: true }
}

/**
 * Where the shape's origin must move so the edge opposite the clicked handle stays put when
 * the size changes from (w, h) to (newW, newH). Accounts for rotation.
 */
export function getAnchoredPosition(
	shape: { x: number; y: number; rotation: number },
	handle: TLSelectionHandle,
	size: { w: number; h: number },
	newSize: { w: number; h: number }
): { x: number; y: number } {
	const dx = handle.includes('left') ? size.w - newSize.w : 0
	const dy = handle.includes('top') ? size.h - newSize.h : 0
	const offset = Vec.Rot(new Vec(dx, dy), shape.rotation)
	return { x: shape.x + offset.x, y: shape.y + offset.y }
}

export class FitTextShapeUtil extends TextShapeUtil {
	override onDoubleClickEdge(shape: TLTextShape, info: TLClickEventInfo) {
		return fitText(this, shape, info)
	}

	override onDoubleClickCorner(shape: TLTextShape, info: TLClickEventInfo) {
		return fitText(this, shape, info)
	}
}

interface LineMeasureOpts {
	fontFamily: string
	fontSize: number
	lineHeight: number
	fontWeight: string
	fontStyle: string
	maxWidth: number
}

/**
 * Lays the rich text out at its current wrapping width and returns the width of its widest line
 * and its height. measureHtml only reports the box, which stays at maxWidth once anything wraps,
 * so we read each line's rect off a Range instead. The element is a clone of tldraw's own measuring
 * element so it inherits the same text styles.
 */
export function measureWrappedLines(editor: Editor, html: string, opts: LineMeasureOpts) {
	const container = editor.getContainer()
	const template = container.querySelector('.tl-text-measure')
	const elm = (template?.cloneNode(false) ??
		container.ownerDocument.createElement('div')) as HTMLDivElement
	elm.classList.add('tl-text', 'tl-text-measure')
	Object.entries({
		'font-family': opts.fontFamily,
		'font-style': opts.fontStyle,
		'font-weight': opts.fontWeight,
		'font-size': `${opts.fontSize}px`,
		'line-height': `${opts.fontSize * opts.lineHeight}px`,
		'--tl-rich-text-heading-line-height': `${opts.lineHeight}`,
		padding: '0px',
		'max-width': `${opts.maxWidth}px`,
		'min-width': '',
		'overflow-wrap': 'break-word',
		'text-align': 'left',
	}).forEach(([key, value]) => elm.style.setProperty(key, value))
	const fragment = DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true })
	if (fragment) elm.append(fragment)
	container.appendChild(elm)
	try {
		const box = elm.getBoundingClientRect()
		// Only text nodes: a paragraph element's own rect spans the full wrapping width.
		const walker = container.ownerDocument.createTreeWalker(elm, NodeFilter.SHOW_TEXT)
		const textNodes: Node[] = []
		while (walker.nextNode()) textNodes.push(walker.currentNode)
		// Measure word runs only: the space a line wraps at hangs past its edge and would
		// otherwise count towards the width.
		const rights = textNodes.flatMap((node) =>
			Array.from((node.textContent ?? '').matchAll(/\S+/g)).flatMap((match) => {
				const range = container.ownerDocument.createRange()
				range.setStart(node, match.index ?? 0)
				range.setEnd(node, (match.index ?? 0) + match[0].length)
				return Array.from(range.getClientRects() as ArrayLike<DOMRect>)
					.filter((rect) => rect.width > 0)
					.map((rect) => rect.right - box.left)
			})
		)
		// Rects are in screen space, so undo any zoom/transform applied to the container.
		const zoom = box.width / elm.offsetWidth || 1
		return { w: Math.max(0, ...rights) / zoom, h: elm.offsetHeight }
	} finally {
		elm.remove()
	}
}

/**
 * Fixed-width text keeps its line breaks: the width shrinks to the widest current line. Text
 * height always hugs its content, so only the width needs changing.
 */
function fitText(
	util: TextShapeUtil,
	shape: TLTextShape,
	info: TLClickEventInfo
): TLShapePartial<TLTextShape> | undefined {
	const handle = getClickedHandle(info)
	const axes = getFitAxes(handle)
	if (!axes?.horizontal || !handle) return undefined
	if (shape.props.autoSize) return undefined

	const { scale } = shape.props
	const dv = getDisplayValues<TLTextShape, TextShapeUtilDisplayValues>(util, shape)
	const current = util.getMinDimensions(shape)
	const lines = measureWrappedLines(
		util.editor,
		renderHtmlFromRichTextForMeasurement(util.editor, shape.props.richText),
		{ ...dv, maxWidth: Math.max(16, Math.floor(shape.props.w)) }
	)
	// +1 so the widest line doesn't re-wrap at exactly its own width.
	const w = Math.max(16, Math.ceil(lines.w) + 1)
	if (Math.abs(w - shape.props.w) < 0.5) return undefined

	const position = getAnchoredPosition(
		shape,
		handle,
		{ w: current.width * scale, h: current.height * scale },
		{ w: w * scale, h: current.height * scale }
	)
	return { id: shape.id, type: 'text', ...position, props: { w } }
}

export class FitGeoShapeUtil extends GeoShapeUtil {
	override onDoubleClickEdge(shape: TLGeoShape, info: TLClickEventInfo) {
		return fitGeo(this, shape, info)
	}

	override onDoubleClickCorner(shape: TLGeoShape, info: TLClickEventInfo) {
		return fitGeo(this, shape, info)
	}
}

/**
 * Sizes a labelled geo shape to its label plus padding, keeping the label's current line breaks.
 * Unlabelled shapes keep default behavior.
 */
function fitGeo(
	util: GeoShapeUtil,
	shape: TLGeoShape,
	info: TLClickEventInfo
): TLShapePartial<TLGeoShape> | undefined {
	const handle = getClickedHandle(info)
	const axes = getFitAxes(handle)
	if (!axes || !handle) return undefined
	if (!util.getText(shape)?.trim()) return undefined

	const { scale, w, h, growY } = shape.props
	const dv = getDisplayValues<TLGeoShape, GeoShapeUtilDisplayValues>(util, shape)
	const lines = measureWrappedLines(
		util.editor,
		renderHtmlFromRichTextForMeasurement(util.editor, shape.props.richText),
		{
			fontFamily: dv.labelFontFamily,
			fontSize: dv.labelFontSize,
			lineHeight: dv.labelLineHeight,
			fontWeight: dv.labelFontWeight,
			fontStyle: dv.labelFontStyle,
			maxWidth: Math.max(
				Math.ceil(dv.labelMinWidth + dv.labelExtraPadding),
				Math.ceil(w / scale - dv.labelPadding * 2)
			),
		}
	)
	const unscaledW = axes.horizontal
		? Math.max(Math.ceil(lines.w) + 1 + dv.labelPadding * 2, dv.minSizeWithLabel)
		: w / scale
	const unscaledH = axes.vertical
		? Math.max(lines.h + dv.labelPadding * 2, dv.minSizeWithLabel)
		: h / scale

	const size = { w, h: h + growY }
	const newSize = { w: unscaledW * scale, h: axes.vertical ? unscaledH * scale : size.h }
	if (Math.abs(newSize.w - size.w) < 0.5 && Math.abs(newSize.h - size.h) < 0.5) return undefined

	const position = getAnchoredPosition(shape, handle, size, newSize)
	return {
		id: shape.id,
		type: 'geo',
		...position,
		props: axes.vertical ? { w: newSize.w, h: newSize.h, growY: 0 } : { w: newSize.w },
	}
}

export const fitToContentShapeUtils = [FitTextShapeUtil, FitGeoShapeUtil]
