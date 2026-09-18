import { useCallback, useEffect, useMemo } from 'react'
import { Editor, TLShape, useValue } from 'tldraw'
import { OutlineShape } from './tree-model'
import { isShapeFlaggedHidden } from './visibility'

function shapeText(editor: Editor, shape: TLShape) {
	if (shape.type === 'frame') return (shape.props as { name?: string }).name
	return editor.getShapeUtil(shape).getText(shape)
}

function fontSize(shape: TLShape): Pick<OutlineShape, 'size' | 'scale'> {
	const props = shape.props as { size?: unknown; scale?: unknown }
	if (typeof props.size !== 'string') return {}
	return { size: props.size, scale: typeof props.scale === 'number' ? props.scale : undefined }
}

export function toOutlineShape(editor: Editor, shape: TLShape): OutlineShape {
	return {
		id: shape.id,
		type: shape.type,
		parentId: shape.parentId,
		index: shape.index,
		name: typeof shape.meta.name === 'string' ? shape.meta.name : undefined,
		text: shapeText(editor, shape),
		...fontSize(shape),
		isLocked: shape.isLocked,
		isHidden: isShapeFlaggedHidden(shape),
	}
}

/**
 * The current page's shapes, reduced to what the outline shows. The value is serialised so
 * moving or resizing shapes on the canvas (which doesn't change the outline) never re-renders.
 */
export function useOutlineShapes(editor: Editor) {
	const key = useValue(
		'outline shapes',
		() =>
			JSON.stringify({
				pageId: editor.getCurrentPageId(),
				shapes: editor.getCurrentPageShapes().map((s) => toOutlineShape(editor, s)),
			}),
		[editor]
	)
	return useMemo(() => JSON.parse(key) as { pageId: string; shapes: OutlineShape[] }, [key])
}

export interface OutlinePanelState {
	collapsed: boolean
	width: number
}

const DEFAULT_PANEL_STATE: OutlinePanelState = { collapsed: true, width: 260 }

/** Panel state lives in the tldraw document meta, so it is saved per file. */
export function updateOutlinePanelState(editor: Editor, patch: Partial<OutlinePanelState>) {
	const meta = editor.getDocumentSettings().meta
	const current = meta.outlinePanel as Partial<OutlinePanelState> | undefined
	editor.run(
		() =>
			editor.updateDocumentSettings({
				meta: { ...meta, outlinePanel: { ...DEFAULT_PANEL_STATE, ...current, ...patch } },
			}),
		{ history: 'ignore' }
	)
}

export function useOutlinePanelState(editor: Editor) {
	const stored = useValue(
		'outline panel state',
		() => editor.getDocumentSettings().meta.outlinePanel as Partial<OutlinePanelState> | undefined,
		[editor]
	)
	const state: OutlinePanelState = { ...DEFAULT_PANEL_STATE, ...stored }

	const update = useCallback(
		(patch: Partial<OutlinePanelState>) => updateOutlinePanelState(editor, patch),
		[editor]
	)

	return [state, update] as const
}

/**
 * Cmd/Ctrl+F opens the panel's layer search. Listens on the document rather than the tldraw
 * container: the DOM focus may sit on the body while the editor counts as focused, the same
 * way {@link CameraBookmarkHotkeys} does it.
 */
export function useOutlineSearchHotkey(editor: Editor, onRequest: () => void) {
	useEffect(() => {
		const container = editor.getContainer()
		const doc = container.ownerDocument

		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key !== 'f' && e.key !== 'F') return
			if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return
			const active = doc.activeElement
			if (active && active !== doc.body && !container.contains(active)) return
			// Editing a shape's text: leave Cmd+F to the text editor / browser.
			if (editor.getEditingShapeId() !== null) return

			e.preventDefault()
			e.stopPropagation()
			onRequest()
		}

		doc.addEventListener('keydown', onKeyDown, { capture: true })
		return () => doc.removeEventListener('keydown', onKeyDown, { capture: true })
	}, [editor, onRequest])
}
