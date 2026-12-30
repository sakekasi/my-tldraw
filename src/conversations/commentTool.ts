import { Notice } from 'obsidian'
import { Editor, StateNode, TLPointerEventInfo } from 'tldraw'
import type { Conversations } from './controller'
function place(state: Conversations, editor: Editor, info: TLPointerEventInfo) {
	const point = editor.inputs.getCurrentPagePoint()
	const shape =
		info.target === 'shape' ? info.shape : editor.getShapeAtPoint(point, { hitInside: true })
	const { x, y } = shape ? editor.getPointInShapeSpace(shape, point) : point
	const id = crypto.randomUUID(),
		now = new Date().toISOString()
	const session = state.session(editor)
	if (!session) {
		new Notice('Drawing conversations are still loading')
		return
	}
	session.dispatch({
		type: 'Place',
		thread: {
			id,
			drawingId: session.snapshot().drawing.id,
			pageId: editor.getCurrentPageId(),
			anchor: shape
				? { kind: 'shape', shapeId: shape.id, point: { x, y } }
				: { kind: 'page', point: { x, y } },
			createdAt: now,
			updatedAt: now,
			status: 'open',
			sentMessageIds: [],
		},
	})
}

export function commentTool(state: Conversations) {
	return class CommentTool extends StateNode {
		static override id = 'feedback'
		override onPointerDown(info: TLPointerEventInfo) {
			if (info.button !== 0) return
			place(state, this.editor, info)
			this.editor.setCurrentTool('select')
		}
		override onCancel() {
			this.editor.setCurrentTool('select')
		}
	}
}
