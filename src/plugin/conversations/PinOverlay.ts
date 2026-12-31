import { atom, Circle2d, Editor, OverlayUtil, TLOverlay } from 'tldraw'
import type { Model, Session } from './model'
import { position } from './position'

type PinOverlay = TLOverlay<{ id: string; x: number; y: number }>
export function pinsOnPage(editor: Editor, m: Model) {
	if (!m.ui.visible) return []
	const page = editor.getCurrentPageId()
	return Object.values(m.conversations).filter(
		(t) => t.status === 'open' && !t.detached && t.pageId === page && position(editor, t)
	)
}

export function togglePin(session: Session, id: string) {
	session.view({
		popup: session.snapshot().ui.popup === id ? undefined : id,
		hoveredConversationId: undefined,
	})
}

export class PinOverlayUtil extends OverlayUtil<PinOverlay> {
	static override type = 'conversation_pin'
	override options = { zIndex: 300 }
	readonly source = atom<{ model: Model; session: Session; accent: string; border: string } | null>(
		'conversation pins',
		null
	)
	readonly focused = atom<string | undefined>('focused pin', undefined)
	override isActive() {
		return !!this.source.get()?.model.ui.visible
	}
	override getOverlays(): PinOverlay[] {
		const source = this.source.get()
		if (!source) return []
		return pinsOnPage(this.editor, source.model)
			.map((t) => {
				const { x, y } = position(this.editor, t)!
				return {
					id: 'conversation_pin:' + t.id,
					type: PinOverlayUtil.type,
					props: { id: t.id, x, y },
				}
			})
			.reverse()
	}
	override getGeometry({ props: { x, y } }: PinOverlay) {
		const zoom = this.editor.getZoomLevel()
		const radius = (this.editor.getInstanceState().isCoarsePointer ? 22 : 16) / zoom
		return new Circle2d({ x: x - radius, y: y - 16 / zoom - radius, radius, isFilled: true })
	}
	override getCursor() {
		return 'pointer' as const
	}
	override onPointerDown(pin: PinOverlay) {
		const source = this.source.get()
		if (source) togglePin(source.session, pin.props.id)
	}
	override render(ctx: CanvasRenderingContext2D, pins: PinOverlay[]) {
		const source = this.source.get()
		if (!source) return
		const zoom = this.editor.getZoomLevel()
		const hover = this.editor.overlays.getHoveredOverlayId()
		const focused = this.focused.get()
		// tldraw supplies the same page transform used for selection handles.
		for (let i = pins.length - 1; i >= 0; i--) {
			const pin = pins[i],
				{ x, y, id } = pin.props
			const active = pin.id === hover || id === source.model.ui.popup || id === focused
			drawPin(ctx, x, y, zoom, active, source.accent, source.border)
		}
	}
}

export function hitsPin(editor: Editor, event: React.PointerEvent | PointerEvent) {
	const point = editor.screenToPage({ x: event.clientX, y: event.clientY })
	return editor.overlays.getOverlayAtPoint(point)?.type === PinOverlayUtil.type
}

export function drawPin(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	zoom: number,
	active: boolean,
	accent: string,
	border: string
) {
	const scale = (active ? 1.12 : 1) / zoom
	ctx.save()
	ctx.translate(x, y)
	ctx.scale(scale, scale)
	ctx.beginPath()
	ctx.roundRect(-15, -31, 30, 30, [15, 15, 15, 2])
	if (active) {
		ctx.strokeStyle = accent
		ctx.globalAlpha = 0.35
		ctx.lineWidth = 8
		ctx.stroke()
		ctx.globalAlpha = 1
	}
	ctx.fillStyle = accent
	ctx.fill()
	ctx.strokeStyle = border
	ctx.lineWidth = 2
	ctx.stroke()
	ctx.restore()
}
