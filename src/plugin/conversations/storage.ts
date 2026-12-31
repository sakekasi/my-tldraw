import type { App, Vault } from 'obsidian'
import {
	Annotation,
	Attachment,
	Conversation,
	Message,
	Model,
	draft,
	emptyModel,
	sent,
} from './model'
export const folder = 'Canvas Conversations'
// Only sent messages belong in the vault.
export type Stored = Omit<Conversation, 'sentMessageIds' | 'draftMessageId'> & {
	schemaVersion: 1
	filePath: string
	messages: Message[]
	attachments?: Attachment[]
	annotations?: Annotation[]
}
export function serialize(m: Model, id: string): Stored {
	const t = m.conversations[id]
	// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Omit local message IDs from the stored record.
	const { draftMessageId, sentMessageIds, ...rest } = t
	const messages = sent(m, t)
	return {
		...rest,
		schemaVersion: 1,
		filePath: m.drawing.vaultPath,
		messages,
		attachments: messages.flatMap((x) =>
			x.attachmentIds.map((k) => m.attachments[k]).filter(Boolean)
		),
		annotations: messages.flatMap((x) =>
			x.annotationIds.map((k) => m.annotations[k]).filter(Boolean)
		),
	}
}
type Local = {
	thread: Conversation
	message: Message
	attachments: Attachment[]
	annotations: Annotation[]
}
export function localDrafts(m: Model): Local[] {
	return Object.values(m.conversations).flatMap((thread) => {
		const message = draft(m, thread)
		return message
			? [
					{
						thread,
						message,
						attachments: message.attachmentIds.map((k) => m.attachments[k]).filter(Boolean),
						annotations: message.annotationIds.map((k) => m.annotations[k]).filter(Boolean),
					},
				]
			: []
	})
}
export function hydrate(path: string, records: Stored[], local: Local[], fallbackId: string) {
	const rows = records.filter((r) => r.filePath === path)
	const m = emptyModel({
		id: rows[0]?.drawingId ?? local[0]?.thread.drawingId ?? fallbackId,
		vaultPath: path,
	})
	function refs(r: { attachments?: Attachment[]; annotations?: Annotation[] }) {
		for (const a of r.attachments ?? []) m.attachments[a.id] = a
		for (const a of r.annotations ?? []) m.annotations[a.id] = a
	}
	for (const row of rows) {
		// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Strip storage fields from the conversation.
		const { messages, filePath, schemaVersion, attachments, annotations, ...t } = row
		refs(row)
		m.conversations[t.id] = {
			...t,
			drawingId: m.drawing.id,
			sentMessageIds: messages.map((x) => x.id),
		}
		for (const x of messages) m.messages[x.id] = x
	}
	for (const r of local) {
		const { thread, message } = r
		// A crash after vault commit can leave an obsolete local copy.
		if (m.messages[message.id] || message.conversationId !== thread.id) continue
		const t = m.conversations[thread.id] ?? (thread.sentMessageIds.length ? undefined : thread)
		if (!t) continue
		refs(r)
		m.conversations[t.id] = { ...t, draftMessageId: message.id }
		m.messages[message.id] = message
	}
	return m
}
const key = (path: string) => 'canvas-conversations:drafts:' + path
export class ConversationStorage {
	private pending = Promise.resolve()
	constructor(private app: Pick<App, 'vault' | 'loadLocalStorage' | 'saveLocalStorage'>) {}
	private get vault(): Vault {
		return this.app.vault
	}
	local(m: Model) {
		this.app.saveLocalStorage(key(m.drawing.vaultPath), localDrafts(m))
	}
	// Cache only paths and file stamps between opens. Old filenames contain no drawing ID.
	private paths = new Map<string, { path: string; stamp: string }>()
	async load(path: string, onError: (file: string, error: unknown) => void) {
		await this.pending
		const rows: Stored[] = []
		for (const f of this.vault.getFiles()) {
			if (f.parent?.path !== folder || f.extension !== 'json') continue
			const stamp = f.stat.mtime + '-' + f.stat.size
			const cached = this.paths.get(f.path)
			if (cached?.stamp === stamp && cached.path !== path) continue
			try {
				const r: Stored = JSON.parse(await this.vault.read(f))
				if (
					r?.schemaVersion !== 1 ||
					r.id !== f.basename ||
					typeof r.filePath !== 'string' ||
					typeof r.updatedAt !== 'string' ||
					typeof r.drawingId !== 'string' ||
					typeof r.pageId !== 'string' ||
					!['open', 'resolved'].includes(r.status) ||
					!['shape', 'page'].includes(r.anchor?.kind) ||
					!Number.isFinite(r.anchor?.point?.x) ||
					!Number.isFinite(r.anchor?.point?.y) ||
					(r.attachments !== undefined &&
						(!Array.isArray(r.attachments) || r.attachments.some((a) => !a?.id))) ||
					(r.annotations !== undefined &&
						(!Array.isArray(r.annotations) || r.annotations.some((a) => !a?.id))) ||
					!Array.isArray(r.messages) ||
					r.messages.some(
						(x) =>
							!x?.id ||
							x.conversationId !== r.id ||
							!x.sentAt ||
							typeof x.body !== 'string' ||
							!Array.isArray(x.attachmentIds) ||
							!Array.isArray(x.annotationIds)
					)
				)
					throw Error('Invalid conversation record')
				this.paths.set(f.path, { path: r.filePath, stamp })
				if (r.filePath === path) rows.push(r)
			} catch (error) {
				onError(f.path, error)
			}
		}
		return hydrate(path, rows, this.app.loadLocalStorage(key(path)) ?? [], crypto.randomUUID())
	}
	clearLocal(path: string) {
		this.app.saveLocalStorage(key(path), null)
	}
	save(m: Model, id: string) {
		const path = folder + '/' + id + '.json'
		const data = JSON.stringify(serialize(m, id), null, 2)
		const write = this.pending.then(async () => {
			if (!this.vault.getAbstractFileByPath(folder)) await this.vault.createFolder(folder)
			const f = this.vault.getFileByPath(path)
			if (f) await this.vault.modify(f, data)
			else await this.vault.create(path, data)
			this.paths.delete(path)
		})
		this.pending = write.catch(() => {})
		return write
	}
}
