import { Editor, TLPageId, TLShapeId } from 'tldraw'
import { expect, it } from 'vitest'
import { Conversation, emptyModel, Session } from 'src/plugin/conversations/model'
import { PinOverlayUtil } from 'src/plugin/conversations/PinOverlay'

const page = 'page:one' as TLPageId
function fixture() {
	const model = emptyModel({ id: 'drawing', vaultPath: 'Drawing.md' })
	const thread: Conversation = {
		id: 'pin',
		drawingId: 'drawing',
		pageId: page,
		anchor: { kind: 'page', point: { x: 80, y: 100 } },
		status: 'open',
		createdAt: '',
		updatedAt: '',
		sentMessageIds: [],
	}
	model.conversations.pin = thread
	const session = new Session(model, { local() {}, async save() {}, onError() {} })
	let zoom = 1
	const util = new PinOverlayUtil({
		getZoomLevel: () => zoom,
		getInstanceState: () => ({ isCoarsePointer: false }),
		getCurrentPageId: () => page,
		getShape: () => undefined,
	} as unknown as Editor)
	util.source.set({ model, session, accent: 'purple', border: 'white' })
	return {
		util,
		session,
		model,
		thread,
		setZoom: (z: number) => {
			zoom = z
		},
	}
}

it('anchors the hit target to a page point while keeping its diameter constant on screen', () => {
	const { util, setZoom } = fixture()
	for (const z of [0.25, 1, 3]) {
		setZoom(z)
		const pin = util.getOverlays()[0]
		const { bounds } = util.getGeometry(pin)
		expect(bounds.w * z).toBeCloseTo(32)
		expect(bounds.midX).toBeCloseTo(80)
		expect(bounds.maxY).toBeCloseTo(100)
	}
})
it('toggles the thread through the native pointer handler', () => {
	const { util, session } = fixture()
	const pin = util.getOverlays()[0]
	util.onPointerDown(pin)
	expect(session.snapshot().ui.popup).toBe('pin')
	util.onPointerDown(pin)
	expect(session.snapshot().ui.popup).toBeUndefined()
})
it('omits hidden, detached, resolved, missing and off-page pins', () => {
	const { model, thread, util } = fixture()
	model.ui.visible = false
	expect(util.getOverlays()).toEqual([])
	model.ui.visible = true
	for (const change of [
		{ detached: true },
		{ status: 'resolved' as const },
		{ pageId: 'page:other' as TLPageId },
		{
			anchor: {
				kind: 'shape' as const,
				point: { x: 0, y: 0 },
				shapeId: 'shape:missing' as TLShapeId,
			},
		},
	]) {
		model.conversations.pin = { ...thread, ...change }
		expect(util.getOverlays()).toEqual([])
	}
})
