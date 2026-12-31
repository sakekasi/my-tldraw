import type { TLPageId, TLShapeId, VecLike } from 'tldraw'
export type Anchor =
	{ kind: 'page'; point: VecLike } | { kind: 'shape'; shapeId: TLShapeId; point: VecLike }
export interface Drawing {
	id: string
	vaultPath: string
}
export interface Message {
	id: string
	conversationId: string
	body: string
	authorId: string
	initials?: string
	attachmentIds: string[]
	annotationIds: string[]
	createdAt: string
	sentAt?: string
	editedAt?: string
	revision?: number
}
export interface Annotation {
	id: string
	sourceMessageId: string
	sourceRevision: number
	replyMessageId?: string
	range: { start: number; end: number }
	quote: string
	prefix: string
	suffix: string
	comment: string
}
export type Attachment = { id: string; name: string; createdAt: string } & (
	| { type: 'image'; path: string; width: number; height: number }
	| { type: 'file'; path: string; mimeType: string }
	| {
			type: 'selection'
			drawingId: string
			pageId: TLPageId
			shapeIds: TLShapeId[]
			snapshotPath: string
			thumbnailPath: string
	  }
)
export interface Conversation {
	id: string
	drawingId: string
	pageId: TLPageId
	anchor: Anchor
	titleOverride?: string
	createdAt: string
	updatedAt: string
	sentMessageIds: string[]
	draftMessageId?: string
	status: 'open' | 'resolved'
	resolutionReason?: 'manual' | 'shape-deleted'
	detached?: boolean
}
export interface Model {
	drawing: Drawing
	conversations: Record<string, Conversation>
	messages: Record<string, Message>
	attachments: Record<string, Attachment>
	annotations: Record<string, Annotation>
	ui: {
		detail?: string
		popup?: string
		hoveredConversationId?: string
		visible: boolean
		query: string
		open: boolean
		resolved: boolean
		pending: Record<string, boolean>
		errors: Record<string, string>
	}
}
export function emptyModel(drawing: Drawing): Model {
	return {
		drawing,
		conversations: {},
		messages: {},
		attachments: {},
		annotations: {},
		ui: { visible: true, query: '', open: true, resolved: false, pending: {}, errors: {} },
	}
}
export function sent(m: Model, t: Conversation) {
	return t.sentMessageIds.map((id) => m.messages[id])
}
export function draft(m: Model, t: Conversation) {
	return t.draftMessageId ? m.messages[t.draftMessageId] : undefined
}
export function title(m: Model, t: Conversation) {
	const first = m.messages[t.sentMessageIds[0]] ?? draft(m, t)
	return (
		t.titleOverride?.trim() ||
		first?.body.trim().split('\n')[0].slice(0, 80) ||
		m.attachments[first?.attachmentIds[0]]?.name ||
		'Untitled conversation'
	)
}
export function inbox(m: Model) {
	const q = m.ui.query.trim().toLowerCase()
	return Object.values(m.conversations)
		.filter(
			(t) =>
				title(m, t).toLowerCase().includes(q) ||
				sent(m, t).some((msg) => msg.body.toLowerCase().includes(q)) ||
				draft(m, t)?.body.toLowerCase().includes(q)
		)
		.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}
export type Action =
	| { type: 'Place'; thread: Conversation }
	| { type: 'View'; patch: Partial<Omit<Model['ui'], 'errors' | 'pending'>> }
	| { type: 'Edit'; id: string; body: string; messageId: string; now: string }
	| {
			type: 'Excerpt'
			id: string
			messageId: string
			now: string
			annotation: Annotation
			remove?: boolean
	  }
	| { type: 'Send'; id: string; now: string }
	| { type: 'Saved'; id: string; message: Message }
	| { type: 'Failed'; id: string }
	| { type: 'Status'; id: string; status: Conversation['status']; now: string }
	| { type: 'Deleted'; shapeId: TLShapeId; now: string }
	| { type: 'Rename'; path: string }
export type Effect =
	| { type: 'SaveLocalDrafts' }
	| { type: 'SaveConversation'; id: string }
	| { type: 'SendMessage'; id: string; message: Message }
type Result = [Model, Effect[]]
function replace(m: Model, t: Conversation): Model {
	return { ...m, conversations: { ...m.conversations, [t.id]: t } }
}
function commit(m: Model, t: Conversation, message: Message) {
	const next = replace(m, {
		...t,
		draftMessageId: undefined,
		sentMessageIds: [...t.sentMessageIds, message.id],
		updatedAt: message.sentAt!,
	})
	return { ...next, messages: { ...m.messages, [message.id]: message } }
}
export function update(m: Model, a: Action): Result {
	const ui = m.ui
	switch (a.type) {
		case 'View':
			return [{ ...m, ui: { ...ui, ...a.patch } }, []]
		case 'Place':
			return [replace({ ...m, ui: { ...ui, popup: a.thread.id, visible: true } }, a.thread), []]
		case 'Rename':
			return [
				{ ...m, drawing: { ...m.drawing, vaultPath: a.path } },
				[
					{ type: 'SaveLocalDrafts' },
					...Object.values(m.conversations).map((t) => ({
						type: 'SaveConversation' as const,
						id: t.id,
					})),
				],
			]
		case 'Deleted': {
			let next = m
			const effects: Effect[] = []
			for (const t of Object.values(m.conversations)) {
				if (t.anchor.kind !== 'shape' || t.anchor.shapeId !== a.shapeId || t.detached) continue
				next = replace(next, {
					...t,
					detached: true,
					status: 'resolved',
					resolutionReason: t.resolutionReason ?? 'shape-deleted',
					updatedAt: a.now,
				})
				if (next.ui.popup === t.id) next = { ...next, ui: { ...next.ui, popup: undefined } }
				effects.push({ type: 'SaveConversation', id: t.id })
			}
			if (effects.length) effects.push({ type: 'SaveLocalDrafts' })
			return [next, effects]
		}
	}
	const t = m.conversations[a.id]
	if (!t) return [m, []]
	const current = draft(m, t)
	const id = t.id
	const busy = ui.pending[id]
	const progress = (pending: boolean, error = '') => ({
		...ui,
		pending: { ...ui.pending, [id]: pending },
		errors: { ...ui.errors, [id]: error },
	})
	switch (a.type) {
		case 'Status':
			if (busy) return [m, []]
			return [
				replace(
					{ ...m, ui: { ...ui, popup: undefined } },
					{
						...t,
						status: a.status,
						resolutionReason: a.status === 'resolved' ? 'manual' : undefined,
						updatedAt: a.now,
					}
				),
				[{ type: 'SaveConversation', id }, { type: 'SaveLocalDrafts' }],
			]
		case 'Excerpt':
		case 'Edit': {
			if (busy || t.status === 'resolved') return [m, []]
			const msg: Message = {
				...(current ?? {
					id: a.messageId,
					conversationId: id,
					authorId: 'self',
					createdAt: a.now,
					attachmentIds: [],
					annotationIds: [],
				}),
				body: a.type === 'Edit' ? a.body : (current?.body ?? ''),
			}
			let annotations = m.annotations
			if (a.type === 'Excerpt') {
				const item = a.annotation
				const existing = msg.annotationIds.includes(item.id)
				if (
					!existing &&
					(a.remove ||
						annotations[item.id] ||
						!t.sentMessageIds.includes(item.sourceMessageId) ||
						!item.quote.trim())
				)
					return [m, []]
				annotations = { ...annotations }
				if (a.remove) {
					delete annotations[item.id]
					msg.annotationIds = msg.annotationIds.filter((key) => key !== item.id)
				} else {
					annotations[item.id] = { ...item, replyMessageId: msg.id }
					if (!existing) msg.annotationIds = [...msg.annotationIds, item.id]
				}
			}
			const messages = { ...m.messages, [msg.id]: msg }
			if (!msg.body && !msg.attachmentIds.length && !msg.annotationIds.length)
				delete messages[msg.id]
			return [
				replace(
					{ ...m, messages, annotations, ui: progress(false) },
					{ ...t, draftMessageId: messages[msg.id]?.id }
				),
				[{ type: 'SaveLocalDrafts' }],
			]
		}
		case 'Send': {
			if (
				busy ||
				t.status !== 'open' ||
				!current ||
				(!current.body.trim() && !current.attachmentIds.length && !current.annotationIds.length)
			)
				return [m, []]
			const message = { ...current, body: current.body.trim(), sentAt: a.now }
			return [{ ...m, ui: progress(true) }, [{ type: 'SendMessage', id, message }]]
		}
		case 'Failed':
			return [{ ...m, ui: progress(false, 'Could not send. Your draft is still here.') }, []]
		case 'Saved': {
			if (!busy || current?.id !== a.message.id) return [m, []]
			const next = commit({ ...m, ui: progress(false) }, t, a.message)
			return [next, [{ type: 'SaveLocalDrafts' }]]
		}
	}
}

// The candidate snapshot is persisted before the successful transition is published.
export interface Backend {
	local(model: Model): void
	save(model: Model, id: string): Promise<void>
	onError(error: unknown): void
}
export class Session {
	private listeners = new Set<() => void>()
	private writes = Promise.resolve()
	private failures = 0
	async rename(path: string) {
		const before = this.failures
		this.dispatch({ type: 'Rename', path })
		await this.settled()
		return before === this.failures
	}
	constructor(
		private model: Model,
		private backend: Backend,
		readonly navigate: (t: Conversation) => void = () => {}
	) {}
	snapshot = () => this.model
	subscribe = (fn: () => void) => {
		this.listeners.add(fn)
		return () => {
			this.listeners.delete(fn)
		}
	}
	view(patch: Extract<Action, { type: 'View' }>['patch']) {
		this.dispatch({ type: 'View', patch })
	}
	dispatch(action: Action) {
		const [next, effects] = update(this.model, action)
		if (next === this.model) return
		this.model = next
		for (const e of effects) {
			if (e.type === 'SaveLocalDrafts') {
				try {
					this.backend.local(next)
				} catch (error) {
					this.failures++
					this.backend.onError(error)
				}
				continue
			}
			this.writes = this.writes
				.then(async () => {
					const m = this.model,
						t = m.conversations[e.id]
					if (e.type === 'SendMessage') {
						await this.backend.save(commit(m, t, e.message), e.id)
						this.dispatch({ type: 'Saved', id: e.id, message: e.message })
					} else if (t.sentMessageIds.length) await this.backend.save(m, e.id)
				})
				.catch((error) => {
					if (e.type === 'SendMessage') this.dispatch({ type: 'Failed', id: e.id })
					this.failures++
					this.backend.onError(error)
				})
		}
		this.listeners.forEach((fn) => fn())
	}
	settled() {
		return this.writes
	}
}
