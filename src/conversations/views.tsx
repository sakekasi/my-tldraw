import { ItemView, WorkspaceLeaf } from 'obsidian'
import * as React from 'react'
import { createRoot, Root } from 'react-dom/client'
import { useEditor, useValue } from 'tldraw'
import { Conversations, viewType } from './controller'
import { Session } from './model'
import { Pin } from './Pin'
import { position } from './position'
import { Sidebar } from './Sidebar'

type Props = { state: Conversations }
function useRevision(state: Conversations) {
	return React.useSyncExternalStore(state.subscribe, state.snapshot)
}

export function Pins({ state }: Props) {
	const editor = useEditor()
	useRevision(state)
	const session = state.session(editor)
	return session ? <DrawingPins state={state} session={session} /> : null
}
function DrawingPins({ state, session }: Props & { session: Session }) {
	const editor = useEditor()
	const m = React.useSyncExternalStore(session.subscribe, session.snapshot)
	React.useEffect(() => {
		const dismiss = (e: PointerEvent) => {
			if (session.snapshot().ui.popup && !(e.target as Element).closest('.cc-popup,.cc-pin')) {
				session.view({ popup: undefined })
			}
		}
		const doc = editor.getContainer().ownerDocument
		doc.addEventListener('pointerdown', dismiss, true)
		return () => doc.removeEventListener('pointerdown', dismiss, true)
	}, [editor, session])
	const pins = useValue(
		'conversation pins',
		() => {
			const page = editor.getCurrentPageId()
			const bounds = editor.getViewportScreenBounds()
			return Object.values(m.conversations).flatMap((t) => {
				if (t.status !== 'open' || t.pageId !== page) return []
				const point = position(editor, t)
				if (!point) return []
				const { x, y } = editor.pageToViewport(point)
				return [{ t, x, y, w: bounds.w, h: bounds.h }]
			})
		},
		[editor, m.conversations]
	)
	if (!m.ui.visible) return null
	return (
		<>
			{pins.map(({ t, x, y, w, h }) => (
				<Pin
					key={t.id}
					t={t}
					session={session}
					x={x}
					y={y}
					w={w}
					h={h}
					expand={() => void state.show(t.id)}
				/>
			))}
		</>
	)
}

export class ConversationView extends ItemView {
	root?: Root
	constructor(
		leaf: WorkspaceLeaf,
		readonly state: Conversations
	) {
		super(leaf)
	}
	getViewType() {
		return viewType
	}
	getDisplayText() {
		return 'Canvas conversations'
	}
	getIcon() {
		return 'message-circle'
	}
	async onOpen() {
		this.root = createRoot(this.contentEl)
		this.root.render(<ActiveSidebar state={this.state} />)
	}
	async onClose() {
		this.root?.unmount()
	}
}

function ActiveSidebar({ state }: Props) {
	useRevision(state)
	const session = state.session()
	return session ? (
		<Sidebar state={session} />
	) : (
		<p>{state.active ? 'Loading conversations…' : 'Open a drawing to see conversations.'}</p>
	)
}
