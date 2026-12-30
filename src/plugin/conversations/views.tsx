import { ItemView, WorkspaceLeaf } from 'obsidian'
import * as React from 'react'
import { createRoot, Root } from 'react-dom/client'
import { useEditor } from 'tldraw'
import { Conversations, viewType } from './controller'
import { Session } from './model'
import { LivePins } from './Pin'
import { hitsPin } from './PinOverlay'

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

	React.useEffect(() => {
		const dismiss = (e: PointerEvent) => {
			if (
				session.snapshot().ui.popup &&
				!(e.target as Element).closest('.cc-popup') &&
				!(editor.getContainer().contains(e.target as Node) && hitsPin(editor, e))
			) {
				session.view({ popup: undefined })
			}
		}
		const doc = editor.getContainer().ownerDocument
		doc.addEventListener('pointerdown', dismiss, true)
		return () => doc.removeEventListener('pointerdown', dismiss, true)
	}, [editor, session])
	return <LivePins editor={editor} session={session} expand={(id) => void state.show(id)} />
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
	const session = state.selectedSession
	const { drawings, selectedDrawingId, load } = state.workspace
	return (
		<div className="cc-drawing-panel">
			<select
				className="cc-drawing-picker"
				aria-label="Conversation drawing"
				value={selectedDrawingId ?? ''}
				onChange={(e) => state.dispatch({ type: 'DrawingPicked', id: e.currentTarget.value })}
			>
				<option value="" disabled>
					Choose a drawing…
				</option>
				{Object.values(drawings).map(({ id, vaultPath }) => (
					<option key={id} value={id}>
						{vaultPath}
					</option>
				))}
			</select>
			{session ? (
				<Sidebar key={session.snapshot().drawing.id} state={session} />
			) : load.kind === 'failed' ? (
				<button onClick={() => state.dispatch({ type: 'RetryRequested' })}>
					Retry loading conversations
				</button>
			) : (
				<p className="cc-sidebar-placeholder" role="status">
					{selectedDrawingId
						? 'Loading conversations…'
						: 'Choose or open a drawing to see conversations.'}
				</p>
			)}
		</div>
	)
}
