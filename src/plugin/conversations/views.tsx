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
	const paths = state.drawings()
	return (
		<div className="cc-drawing-panel">
			<select
				className="cc-drawing-picker"
				aria-label="Conversation drawing"
				value={state.selectedPath ?? ''}
				onChange={(e) =>
					state.selectDrawing({ type: 'DrawingPicked', path: e.currentTarget.value })
				}
			>
				<option value="" disabled>
					Choose a drawing…
				</option>
				{paths.map((path) => (
					<option key={path} value={path}>
						{path}
					</option>
				))}
			</select>
			{session ? (
				<Sidebar key={session.snapshot().drawing.id} state={session} />
			) : state.failed ? (
				<button
					onClick={() => state.selectDrawing({ type: 'DrawingPicked', path: state.selectedPath! })}
				>
					Retry loading conversations
				</button>
			) : (
				<p className="cc-sidebar-placeholder" role="status">
					{state.selectedPath
						? 'Loading conversations…'
						: 'Choose or open a drawing to see conversations.'}
				</p>
			)}
		</div>
	)
}
