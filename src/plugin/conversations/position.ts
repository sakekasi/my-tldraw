import type { Editor } from 'tldraw'
import type { Conversation } from './model'
export function position(editor: Editor, t: Conversation) {
	const a = t.anchor
	if (t.detached) return
	if (a.kind === 'page') return a.point
	if (editor.getShape(a.shapeId))
		return editor.getShapePageTransform(a.shapeId).applyToPoint(a.point)
}
