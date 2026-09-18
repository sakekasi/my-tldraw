import { useEffect } from 'react'
import { TLShape, useEditor } from 'tldraw'

type ColoredLabelShape = TLShape & { props: { color: string; labelColor: string } }

function hasLabelColor(shape: TLShape): shape is ColoredLabelShape {
	return 'labelColor' in shape.props && 'color' in shape.props
}

function withLabelColor<T extends TLShape>(shape: T): T {
	if (!hasLabelColor(shape)) return shape
	if (shape.props.labelColor === shape.props.color) return shape
	return { ...shape, props: { ...shape.props, labelColor: shape.props.color } }
}

/**
 * tldraw keeps a shape's label color separate from its `color`, and the style panel only
 * edits `color`. Keep them in step so the color swatch recolors the label text too.
 */
export function LabelColorSync() {
	const editor = useEditor()

	useEffect(() => {
		const removeCreate = editor.sideEffects.registerBeforeCreateHandler('shape', (shape, source) => {
			if (source !== 'user') return shape
			return withLabelColor(shape)
		})
		const removeChange = editor.sideEffects.registerBeforeChangeHandler('shape', (prev, next, source) => {
			if (source !== 'user') return next
			if (!hasLabelColor(prev) || !hasLabelColor(next)) return next
			if (prev.props.color === next.props.color) return next
			return withLabelColor(next)
		})
		return () => {
			removeCreate()
			removeChange()
		}
	}, [editor])

	return null
}
