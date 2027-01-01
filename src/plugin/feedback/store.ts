import { foldLog, parseLog, serializeEvent } from './comment-log'
import { FeedbackAttachments, FeedbackComment, FeedbackLogEvent } from './types'

export const ATTACHMENT_FILES = {
	regionPng: 'region.png',
	fullPng: 'full.png',
	store: 'store.json',
	state: 'state.json',
	console: 'console.json',
} as const

export type AttachmentName = (typeof ATTACHMENT_FILES)[keyof typeof ATTACHMENT_FILES]

/** Where the log and attachments live: the repo on disk in Obsidian, memory in the gallery. */
export interface FeedbackBackend {
	readLog(): Promise<string>
	appendLog(text: string): Promise<void>
	writeAttachment(id: string, name: AttachmentName, data: Uint8Array | string): Promise<void>
	readAttachment(id: string, name: AttachmentName): Promise<Uint8Array | undefined>
	/** Absolute path, when the backend has one, so Claude can open big files itself. */
	attachmentPath?(id: string, name: AttachmentName): string
}

type Listener = (comments: FeedbackComment[], added?: FeedbackComment) => void

export class FeedbackStore {
	#events: FeedbackLogEvent[] = []
	#comments: FeedbackComment[] = []
	#listeners = new Set<Listener>()

	constructor(readonly backend: FeedbackBackend) {}

	async load() {
		this.#events = parseLog(await this.backend.readLog())
		this.#refresh()
	}

	list(status?: FeedbackComment['status']) {
		return status ? this.#comments.filter((c) => c.status === status) : this.#comments
	}

	get(id: string) {
		return this.#comments.find((c) => c.id === id)
	}

	async add(comment: FeedbackComment, attachments: FeedbackAttachments = {}) {
		const { status: _status, resolution: _resolution, ...logged } = comment
		await this.#writeAttachments(comment, attachments)
		await this.#append({ type: 'comment', comment: logged })
		const added = this.get(comment.id)
		this.#listeners.forEach((listener) => listener(this.#comments, added))
		return added
	}

	async resolve(id: string, note: string, now = new Date()) {
		if (!this.get(id)) throw new Error(`No feedback comment with id ${id}`)
		await this.#append({ type: 'resolve', id, at: now.toISOString(), note })
		this.#listeners.forEach((listener) => listener(this.#comments))
		return this.get(id)
	}

	subscribe(listener: Listener) {
		this.#listeners.add(listener)
		return () => {
			this.#listeners.delete(listener)
		}
	}

	/** Resolves with the next comment added, or undefined on timeout/abort. */
	waitForNext(timeoutMs: number, signal?: AbortSignal) {
		return new Promise<FeedbackComment | undefined>((resolve) => {
			const finish = (comment?: FeedbackComment) => {
				clearTimeout(timer)
				unsubscribe()
				signal?.removeEventListener('abort', onAbort)
				resolve(comment)
			}
			const onAbort = () => finish()
			const unsubscribe = this.subscribe((_, added) => {
				if (added) finish(added)
			})
			const timer = setTimeout(() => finish(), timeoutMs)
			signal?.addEventListener('abort', onAbort)
		})
	}

	async #append(event: FeedbackLogEvent) {
		await this.backend.appendLog(serializeEvent(event))
		this.#events.push(event)
		this.#refresh()
	}

	#refresh() {
		this.#comments = foldLog(this.#events)
	}

	async #writeAttachments(comment: FeedbackComment, attachments: FeedbackAttachments) {
		const { console: consoleEntries, ...state } = comment.snapshot
		const writes: [AttachmentName, Promise<Uint8Array | string> | Uint8Array | string][] = [
			[ATTACHMENT_FILES.state, JSON.stringify(state, null, '\t')],
			[ATTACHMENT_FILES.console, JSON.stringify(consoleEntries, null, '\t')],
		]
		if (attachments.regionPng)
			writes.push([ATTACHMENT_FILES.regionPng, blobBytes(attachments.regionPng)])
		if (attachments.fullPng) writes.push([ATTACHMENT_FILES.fullPng, blobBytes(attachments.fullPng)])
		if (attachments.store) writes.push([ATTACHMENT_FILES.store, JSON.stringify(attachments.store)])
		await Promise.all(
			writes.map(async ([name, data]) => this.backend.writeAttachment(comment.id, name, await data))
		)
	}
}

async function blobBytes(blob: Blob) {
	return new Uint8Array(await blob.arrayBuffer())
}

export class MemoryFeedbackBackend implements FeedbackBackend {
	log = ''
	files = new Map<string, Uint8Array | string>()

	async readLog() {
		return this.log
	}
	async appendLog(text: string) {
		this.log += text
	}
	async writeAttachment(id: string, name: AttachmentName, data: Uint8Array | string) {
		this.files.set(`${id}/${name}`, data)
	}
	async readAttachment(id: string, name: AttachmentName) {
		const data = this.files.get(`${id}/${name}`)
		if (data === undefined) return undefined
		return typeof data === 'string' ? new TextEncoder().encode(data) : data
	}
}

/** Writes `<dir>/comments.jsonl` and `<dir>/<id>/*`. Desktop only (uses Node's fs). */
export class NodeFeedbackBackend implements FeedbackBackend {
	readonly #fs: typeof import('fs/promises')
	readonly #path: typeof import('path')

	constructor(readonly dir: string) {
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- Load desktop modules only on demand.
		this.#fs = require('fs/promises') as typeof import('fs/promises')
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- Load desktop modules only on demand.
		this.#path = require('path') as typeof import('path')
	}

	get logPath() {
		return this.#path.join(this.dir, 'comments.jsonl')
	}

	attachmentPath(id: string, name: AttachmentName) {
		return this.#path.join(this.dir, id, name)
	}

	async readLog() {
		try {
			return await this.#fs.readFile(this.logPath, 'utf8')
		} catch {
			return ''
		}
	}

	async appendLog(text: string) {
		await this.#fs.mkdir(this.dir, { recursive: true })
		await this.#fs.appendFile(this.logPath, text, 'utf8')
	}

	async writeAttachment(id: string, name: AttachmentName, data: Uint8Array | string) {
		await this.#fs.mkdir(this.#path.join(this.dir, id), { recursive: true })
		await this.#fs.writeFile(this.attachmentPath(id, name), data)
	}

	async readAttachment(id: string, name: AttachmentName) {
		try {
			return new Uint8Array(await this.#fs.readFile(this.attachmentPath(id, name)))
		} catch {
			return undefined
		}
	}
}
