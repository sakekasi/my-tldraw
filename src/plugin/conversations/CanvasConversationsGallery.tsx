import '../components/atoms/text-input.css'
import * as React from 'react'
import type { TLPageId } from 'tldraw'
import { GallerySection } from '../../../gallery/registry'
import '../../styles/conversations.css'
import './gallery.css'
import { Session, emptyModel } from './model'
import { Sidebar } from './Sidebar'

export const title = 'Canvas conversations'
const examples = [
	[
		'layout',
		'Multiline reply',
		[
			'Should layout run before rendering?',
			'Yes. The renderer needs the final node positions.\n\nRun layout once after parsing, then reuse those positions when the camera moves.',
		],
	],
	[
		'multiline',
		'Multiline draft',
		['Which paths should we test?'],
		'Start with the happy path.\nThen retry after a timeout.',
	],
	['arrow', 'Single message', ['Label the retry arrow']],
	[
		'draft',
		'Reply draft',
		['Where should the timeout go?', 'On the link between the queue and worker.'],
		'I’ll mark it as 30 seconds.',
	],
	['first', 'New pin', [], 'Should this branch merge here?'],
	[
		'retry',
		'Failed send',
		['What happens if the queue is full?'],
		'Send the request back to the queue.',
	],
	[
		'long',
		'Long thread',
		[
			'How should we handle duplicate events?',
			'Check the event ID before writing to storage.',
			'What if a worker restarts?',
			'Keep the IDs in the database. A local cache disappears on restart.',
			'Does the ID include the source?',
			'Yes, for example production/payment-service/transactions/2026-01-02/evt_01928374650192837465.',
			'How long should we keep those IDs?',
			'Keep them for the entire retry window, plus one hour for delayed deliveries.',
		],
	],
	[
		'done',
		'Resolved',
		[
			'Move validation before dispatch.',
			'Done. Invalid events now go straight to the error queue.',
		],
	],
	[
		'removed',
		'Deleted shape',
		['Can we remove the duplicate parser?', 'The first stage already handles it.'],
	],
] as const
function preview(example: string) {
	const path = example === 'empty' ? 'Empty.md' : 'Pipeline.md'
	const m = emptyModel({ id: path, vaultPath: path })
	const time = (i: number) => new Date(Date.now() - (60 - i) * 60000).toISOString()
	function add(id: string, bodies: readonly string[], body?: string) {
		const resolved = id === 'done' || id === 'removed'
		const sentMessageIds = bodies.map((body, i) => {
			const key = id + i
			m.messages[key] = {
				id: key,
				body,
				conversationId: id,
				authorId: i % 2 ? 'example' : 'self',
				createdAt: time(i),
				sentAt: time(i),
				editedAt: id === 'layout' && i === 1 ? time(2) : undefined,
				attachmentIds: [],
				annotationIds: [],
			}
			return key
		})
		const draftMessageId = body ? id + '-draft' : undefined
		if (body && draftMessageId)
			m.messages[draftMessageId] = {
				id: draftMessageId,
				body,
				conversationId: id,
				authorId: 'self',
				createdAt: time(10),
				attachmentIds: [],
				annotationIds: [],
			}
		m.conversations[id] = {
			id,
			drawingId: path,
			pageId: 'page:1' as TLPageId,
			anchor: { kind: 'page', point: { x: 0, y: 0 } },
			createdAt: time(0),
			updatedAt: time(bodies.length),
			status: resolved ? 'resolved' : 'open',
			resolutionReason: id === 'removed' ? 'shape-deleted' : resolved ? 'manual' : undefined,
			detached: id === 'removed',
			sentMessageIds,
			draftMessageId,
		}
	}

	for (const [id, , messages, body] of examples) {
		if (example === 'live' || example === id) add(id, messages, body)
	}
	if (m.conversations[example]) m.ui.detail = example
	m.ui.resolved = example === 'live'
	const session = new Session(m, { local() {}, async save() {}, onError() {} })
	if (m.conversations.retry) session.dispatch({ type: 'Failed', id: 'retry' })
	return session
}

function Example({ id, label }: { id: string; label: string }) {
	const live = id === 'live'
	const [session, setSession] = React.useState(() => preview(id))
	const model = React.useSyncExternalStore(session.subscribe, session.snapshot)
	return (
		<GallerySection
			title={label}
			description={
				live
					? 'Open a thread, edit a draft or retry a failed send. The JSON updates as you go. The examples below are fixed snapshots.'
					: undefined
			}
		>
			<div className="cc-example">
				<div className="cc-example-context">
					<span>
						Example drawing ·<span className="cc-filename">{model.drawing.vaultPath}</span>
					</span>
					{live && <button onClick={() => setSession(preview(id))}>Reset example</button>}
				</div>
				<div className="cc-example-pair">
					<div className="cc-example-source">
						<header>{live ? 'Live state' : 'State'} · JSON</header>
						<pre tabIndex={0} aria-label={label + ' JSON'}>
							{JSON.stringify(model, null, 2)}
						</pre>
					</div>
					<div className="cc-example-result">
						<fieldset
							disabled={!live}
							aria-label={label}
							ref={(el) => {
								if (el) el.inert = id === 'empty'
							}}
						>
							<Sidebar state={session} />
						</fieldset>
					</div>
				</div>
			</div>
		</GallerySection>
	)
}
export default function CanvasConversationsGallery() {
	return (
		<>
			<Example id="live" label="Interactive inbox" />
			{examples.map(([id, label]) => (
				<Example key={id} id={id} label={label} />
			))}
			<Example id="empty" label="Empty inbox" />
		</>
	)
}
