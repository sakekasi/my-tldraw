import type { TLPageId } from 'tldraw'
import { Session, emptyModel } from './model'
export const examples = [
	[
		'context',
		'Contextual replies',
		[
			'How should we handle failed deliveries?',
			'Keep the **first retry** at `30 seconds`. Double the delay after each failure.',
			'Agreed. Stop after five attempts.',
		],
		'',
	],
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
export function preview(example: string) {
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
		const draftMessageId = body || id === 'context' ? id + '-draft' : undefined
		if (body !== undefined && draftMessageId)
			m.messages[draftMessageId] = {
				id: draftMessageId,
				body,
				conversationId: id,
				authorId: 'self',
				createdAt: time(10),
				attachmentIds: [],
				annotationIds: [],
			}
		if (id === 'context' && draftMessageId) {
			for (const [key, target, quote, comment] of [
				['sent', sentMessageIds[2], 'first retry', 'Keep this configurable.'],
				['pending', draftMessageId, 'Double the delay', 'Cap it at five minutes.'],
			]) {
				const text = bodies[1].replace(/[*`]/g, '')
				const start = text.indexOf(quote),
					end = start + quote.length
				m.annotations[key] = {
					id: key,
					sourceMessageId: sentMessageIds[1],
					sourceRevision: 0,
					replyMessageId: target,
					quote,
					comment,
					range: { start, end },
					prefix: text.slice(Math.max(0, start - 32), start),
					suffix: text.slice(end, end + 32),
				}
				m.messages[target].annotationIds.push(key)
			}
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
