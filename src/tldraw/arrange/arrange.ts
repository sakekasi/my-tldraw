import { Editor, kickoutOccludedShapes, TLShape, TLShapeId, Vec } from 'tldraw'
import { measureSpacing, setSpacing, Spacing, SpacingAxis } from './spacing'
import { TidyBox, tidyUp, TidyResult } from './tidy-up'

export const PLUGIN_ACTION_TIDY_UP = 'tidy-up'

/**
 * The selected shapes we're allowed to lay out, with their axis-aligned page bounds.
 *
 * Mirrors what tldraw's own align/distribute do: shapes whose util opts out of layout (a
 * bound arrow, say) are left alone so we don't tear a diagram apart.
 */
function layoutableShapes(editor: Editor, type: 'align' | 'distribute' | 'pack') {
	const shapes = editor
		.getSelectedShapeIds()
		.map((id) => editor.getShape(id))
		.filter((shape): shape is TLShape => !!shape)

	return shapes
		.filter((shape) => editor.getShapeUtil(shape).canBeLaidOut?.(shape, { type, shapes }) ?? true)
		.map((shape) => ({ shape, bounds: editor.getShapePageBounds(shape) }))
		.filter((entry): entry is { shape: TLShape; bounds: NonNullable<typeof entry.bounds> } =>
			!!entry.bounds
		)
}

function toBoxes(entries: ReturnType<typeof layoutableShapes>): TidyBox[] {
	return entries.map(({ shape, bounds }) => ({
		id: shape.id,
		x: bounds.minX,
		y: bounds.minY,
		w: bounds.width,
		h: bounds.height,
	}))
}

/**
 * Apply page-space destinations to shapes. Positions are stored in parent space, so the
 * page-space delta is rotated by the inverse of the parent's rotation before it's applied —
 * the same conversion `Editor.alignShapes` does for shapes inside rotated frames or groups.
 */
function applyMoves(
	editor: Editor,
	entries: ReturnType<typeof layoutableShapes>,
	moves: TidyResult[],
	historyLabel: string
) {
	if (moves.length === 0) return

	const byId = new Map(entries.map((entry) => [entry.shape.id, entry]))

	editor.markHistoryStoppingPoint(historyLabel)
	editor.run(() => {
		const changes = moves.flatMap((move) => {
			const entry = byId.get(move.id as TLShapeId)
			if (!entry) return []

			const delta = new Vec(move.x - entry.bounds.minX, move.y - entry.bounds.minY)
			const parent = editor.getShapeParent(entry.shape)
			if (parent) delta.rot(-editor.getShapePageTransform(parent).rotation())

			return [
				{
					id: entry.shape.id,
					type: entry.shape.type,
					x: entry.shape.x + delta.x,
					y: entry.shape.y + delta.y,
				},
			]
		})

		editor.updateShapes(changes)
		kickoutOccludedShapes(
			editor,
			changes.map((change) => change.id)
		)
	})
}

/** Snap the selection into an even grid, keeping its current reading order. */
export function tidyUpShapes(editor: Editor) {
	if (editor.getIsReadonly()) return

	const entries = layoutableShapes(editor, 'pack')
	if (entries.length < 2) return

	applyMoves(editor, entries, tidyUp(toBoxes(entries), editor.options.adjacentShapeMargin), 'tidy up')
}

/** The gap between the selected shapes along each axis, as the spacing fields show it. */
export function getSelectionSpacing(editor: Editor): Spacing {
	return measureSpacing(toBoxes(layoutableShapes(editor, 'distribute')))
}

/** Set the gap between the selected shapes along one axis. */
export function setSelectionSpacing(editor: Editor, axis: SpacingAxis, gap: number) {
	if (editor.getIsReadonly()) return

	const entries = layoutableShapes(editor, 'distribute')
	if (entries.length < 2) return

	applyMoves(editor, entries, setSpacing(toBoxes(entries), axis, Math.max(0, gap)), 'set spacing')
}
