import { Box, BoxModel, Editor, TLShapeId } from 'tldraw'

export interface RegisteredEditor {
	editor: Editor
	filePath?: string
}

/** Mounted tldraw editors, so the overlay can tell which canvas (if any) a mark landed on. */
export class EditorRegistry {
	#entries = new Set<RegisteredEditor>()

	register(entry: RegisteredEditor) {
		this.#entries.add(entry)
		return () => {
			this.#entries.delete(entry)
		}
	}

	all() {
		return [...this.#entries]
	}

	/** The editor whose canvas contains the element; UI chrome around the canvas doesn't count. */
	findForCanvasElement(element: Element) {
		return this.all().find(({ editor }) => {
			const canvas = editor.getContainer().querySelector('.tl-canvas')
			return canvas?.contains(element) ?? false
		})
	}

	findByFilePath(filePath: string | undefined) {
		return this.all().find((entry) => entry.filePath === filePath)
	}
}

export interface ShapeCandidate {
	id: TLShapeId
	parentId: string
	bounds: BoxModel
}

/**
 * Picks the shapes a lasso refers to: shapes fully inside it, else shapes it overlaps.
 * Drops shapes whose parent was also picked, so circling a frame yields the frame.
 */
export function chooseShapes(candidates: ShapeCandidate[], lasso: BoxModel): TLShapeId[] {
	const box = Box.From(lasso)
	const inside = candidates.filter((c) => box.contains(Box.From(c.bounds)))
	const picked =
		inside.length > 0 ? inside : candidates.filter((c) => box.collides(Box.From(c.bounds)))
	const ids = new Set(picked.map((c) => c.id as string))
	return picked.filter((c) => !ids.has(c.parentId)).map((c) => c.id)
}

export function screenBoxToPage(editor: Editor, screenBox: BoxModel): BoxModel {
	const topLeft = editor.screenToPage({ x: screenBox.x, y: screenBox.y })
	const bottomRight = editor.screenToPage({
		x: screenBox.x + screenBox.w,
		y: screenBox.y + screenBox.h,
	})
	return { x: topLeft.x, y: topLeft.y, w: bottomRight.x - topLeft.x, h: bottomRight.y - topLeft.y }
}

export function pageBoxToScreen(editor: Editor, pageBox: BoxModel): BoxModel {
	const topLeft = editor.pageToScreen({ x: pageBox.x, y: pageBox.y })
	const bottomRight = editor.pageToScreen({ x: pageBox.x + pageBox.w, y: pageBox.y + pageBox.h })
	return { x: topLeft.x, y: topLeft.y, w: bottomRight.x - topLeft.x, h: bottomRight.y - topLeft.y }
}

export function pickShapesInScreenBox(editor: Editor, screenBox: BoxModel) {
	const pageBox = screenBoxToPage(editor, screenBox)
	const candidates = editor.getCurrentPageShapes().flatMap((shape) => {
		const bounds = editor.getShapePageBounds(shape)
		return bounds ? [{ id: shape.id, parentId: shape.parentId, bounds }] : []
	})
	return { pageBox, shapeIds: chooseShapes(candidates, pageBox) }
}

/** CSS-ish label for one element, e.g. `button.tlui-button[data-testid="tools.select"]`. */
export function describeNode(element: Element) {
	const tag = element.tagName.toLowerCase()
	const testId = element.getAttribute('data-testid')
	if (testId) return `${tag}[data-testid="${testId}"]`
	if (element.id) return `${tag}#${element.id}`
	const classes = Array.from(element.classList)
		.filter((c) => !c.startsWith('is-'))
		.slice(0, 3)
	return classes.length > 0 ? `${tag}.${classes.join('.')}` : tag
}

function nthOfType(element: Element) {
	const siblings = Array.from(element.parentElement?.children ?? []).filter(
		(s) => s.tagName === element.tagName
	)
	return siblings.length > 1 ? `:nth-of-type(${siblings.indexOf(element) + 1})` : ''
}

/** A selector that finds this element again: stops at the nearest id or data-testid ancestor. */
export function buildSelector(element: Element) {
	const parts: string[] = []
	let current: Element | null = element
	while (current && current.tagName !== 'BODY' && parts.length < 8) {
		const isStable = current.id !== '' || current.hasAttribute('data-testid')
		parts.unshift(isStable ? describeNode(current) : describeNode(current) + nthOfType(current))
		if (isStable) break
		current = current.parentElement
	}
	return parts.join(' > ')
}

export function domPath(element: Element) {
	const path: string[] = []
	let current: Element | null = element
	while (current && current.tagName !== 'HTML') {
		path.unshift(describeNode(current))
		current = current.parentElement
	}
	return path
}

interface Fiber {
	type?: unknown
	return?: Fiber | null
}

/** Nearest named React component that rendered this element, read from React's internal fiber. */
export function reactComponentName(element: Element): string | undefined {
	const key = Object.keys(element).find((k) => k.startsWith('__reactFiber$'))
	if (!key) return undefined
	let fiber: Fiber | null = (element as unknown as Record<string, Fiber>)[key] ?? null
	while (fiber) {
		const type = fiber.type as { displayName?: string; name?: string } | string | undefined
		if (typeof type === 'function' || (typeof type === 'object' && type)) {
			const name = type.displayName || type.name
			if (name && /^[A-Z]/.test(name)) return name
		}
		fiber = fiber.return ?? null
	}
	return undefined
}

/** The innermost element that contains the whole box, so a lasso around a toolbar picks the toolbar. */
export function elementForBox(doc: Document, box: BoxModel, ignore: Element) {
	const center = { x: box.x + box.w / 2, y: box.y + box.h / 2 }
	const stack = doc.elementsFromPoint(center.x, center.y).filter((el) => !ignore.contains(el))
	// Hand-drawn lassos overshoot, so an element counts as containing the mark if it does after
	// shrinking the mark a little. Box.contains is strict, hence the extra pixel.
	const slop = Math.max(8, 0.15 * Math.max(box.w, box.h))
	const target = Box.From(box).expandBy(-1)
	const shrunk =
		target.w > slop * 2 && target.h > slop * 2 ? target.clone().expandBy(-slop) : target
	const containing = stack.find((el) =>
		Box.From(rectToBox(el.getBoundingClientRect())).contains(shrunk)
	)
	return containing ?? stack[0]
}

export function rectToBox(rect: DOMRect): BoxModel {
	return { x: rect.x, y: rect.y, w: rect.width, h: rect.height }
}

export function lassoBounds(points: { x: number; y: number }[]): BoxModel {
	const xs = points.map((p) => p.x)
	const ys = points.map((p) => p.y)
	const x = Math.min(...xs)
	const y = Math.min(...ys)
	return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
