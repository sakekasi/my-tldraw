import type { Vault } from 'obsidian'
import type { TLPageId, TLShapeId } from 'tldraw'
import { describe, expect, it } from 'vitest'
import { Session, draft, inbox, title } from 'src/plugin/conversations/model'
import { ConversationStorage, Stored, folder, hydrate, localDrafts, serialize } from 'src/plugin/conversations/storage'

const thread: Stored = {
	id: 'one',
	drawingId: 'a',
	filePath: 'a.md',
	schemaVersion: 1,
	pageId: 'page:1' as TLPageId,
	anchor: { kind: 'shape', shapeId: 'shape:a' as TLShapeId, point: { x: 1, y: 2 } },
	createdAt: '2026-01-01',
	updatedAt: '2026-01-01',
	status: 'open',
	messages: ['Question', 'Reply'].map((body) => ({
		id: body,
		conversationId: 'one',
		sentAt: '2026-01-01',
		body,
		authorId: 'me',
		initials: 'ME',
		createdAt: '2026-01-01',
		attachmentIds: [],
		annotationIds: [],
	})),
}
describe('Canvas conversations', () => {
	it('scopes reply search to the drawing across pages, newest first', () => {
		const newer = { ...thread, id: 'two', pageId: 'page:2' as TLPageId, updatedAt: '2026-01-02' }
		const m = hydrate(
			'a.md',
			[
				thread,
				{ ...thread, id: 'other', filePath: 'b.md' },
				{
					...newer,
					messages: newer.messages.map((x) => ({ ...x, id: x.id + '2', conversationId: 'two' })),
				},
			],
			[],
			'a'
		)
		m.ui.query = 'REPLY'
		expect(inbox(m).map((t) => t.id)).toEqual(['two', 'one'])
		expect(title(m, m.conversations.one)).toBe('Question')
		expect(title(m, { ...m.conversations.one, titleOverride: 'Manual' })).toBe('Manual')
	})
	const model = () => hydrate('a.md', [thread], [], 'a')
	const edit = { type: 'Edit', id: 'one', body: 'draft', messageId: 'new', now: 'today' } as const
	it('keeps one draft across surfaces and reloads, then retries with the same ID', async () => {
		let fail = true
		const s = new Session(model(), {
			local() {},
			async save() {
				if (fail) throw Error()
			},
			onError() {},
		})
		s.dispatch(edit)
		s.view({ detail: 'one', popup: undefined })
		s.dispatch({ ...edit, messageId: 'other', body: 'revised' })
		const m = s.snapshot()
		expect(Object.keys(m.messages)).toHaveLength(3)
		const stored = serialize(m, 'one')
		expect(JSON.stringify(stored)).not.toContain('revised')
		const loaded = hydrate('a.md', [stored], localDrafts(m), 'a')
		expect(draft(loaded, loaded.conversations.one)?.body).toBe('revised')
		const send = { type: 'Send', id: 'one', now: 'later' } as const
		s.dispatch(send)
		await s.settled()
		expect(s.snapshot().ui.errors.one).toBeTruthy()
		expect(s.snapshot().conversations.one.draftMessageId).toBe('new')
		fail = false
		s.dispatch(send)
		s.dispatch(send)
		await s.settled()
		expect(s.snapshot().conversations.one.sentMessageIds).toEqual(['Question', 'Reply', 'new'])
		expect(s.snapshot().messages.new.sentAt).toBe('later')
		expect(s.snapshot().conversations.one.draftMessageId).toBeUndefined()
	})
	it('reloads both messages after rapid send, reply and deletion', async () => {
		const files = new Map<string, string>()
		const vault = {
			getAbstractFileByPath: () => true,
			getFileByPath: (path: string) => (files.has(path) ? path : null),
			create: (path: string, data: string) => files.set(path, data),
			modify: (path: string, data: string) => files.set(path, data),
			getFiles: () => [
				{
					parent: { path: folder },
					extension: 'json',
					stat: { mtime: 1, size: 1 },
					path: 'one.json',
					basename: 'one',
				},
			],
			read: () => files.get(folder + '/one.json'),
		} as unknown as Vault
		const storage = new ConversationStorage({
			vault,
			loadLocalStorage: () => null,
			saveLocalStorage() {},
		})
		const s = new Session(model(), {
			local() {},
			save: (m, id) => storage.save(m, id),
			onError(e) {
				throw e
			},
		})
		s.dispatch(edit)
		s.dispatch({ type: 'Send', id: 'one', now: 'today' })
		s.dispatch({ type: 'Deleted', shapeId: 'shape:a' as TLShapeId, now: 'today' })
		await s.settled()
		const t = (await storage.load('a.md', () => {})).conversations.one
		expect(t.sentMessageIds).toHaveLength(3)
		expect(t.resolutionReason).toBe('shape-deleted')
		s.dispatch({ type: 'Status', id: 'one', status: 'open', now: 'today' })
		expect(s.snapshot().conversations.one).toMatchObject({ detached: true, status: 'open' })
	})
})

it('isolates damaged files and restores drafts after a drawing moves', async () => {
	const local = new Map<string, unknown>()
	const files = new Map([
		['one', JSON.stringify(thread)],
		['broken', '{'],
		['bad', JSON.stringify({ ...thread, id: 'bad', attachments: [null] })],
	])
	const vault = {
		getFiles: () =>
			Array.from(files.keys(), (basename) => ({
				basename,
				path: folder + '/' + basename + '.json',
				parent: { path: folder },
				extension: 'json',
				stat: { mtime: 1, size: 1 },
			})),
		read: (f: { basename: string }) => files.get(f.basename),
		getAbstractFileByPath: () => true,
		getFileByPath: () => ({ basename: 'one' }),
		modify: (f: { basename: string }, data: string) => files.set(f.basename, data),
	} as unknown as Vault
	const db = new ConversationStorage({
		vault,
		loadLocalStorage: (k) => local.get(k),
		saveLocalStorage: (k, v) => {
			local.set(k, v)
		},
	})
	const errors: string[] = []
	const m = await db.load('a.md', (file) => errors.push(file))
	expect(errors).toHaveLength(2)
	expect(Object.keys(m.conversations)).toEqual(['one'])
	const s = new Session(m, {
		local: (m) => db.local(m),
		save: (m, id) => db.save(m, id),
		onError: (e) => {
			throw e
		},
	})
	s.dispatch({ type: 'Edit', id: 'one', messageId: 'draft', body: 'private', now: 'today' })
	expect(await s.rename('folder/b.md')).toBe(true)
	db.clearLocal('a.md')
	const moved = await db.load('folder/b.md', () => {})
	expect(moved.messages.draft.body).toBe('private')
	expect(moved.conversations.one.sentMessageIds).toEqual(['Question', 'Reply'])
	expect(files.get('one')).not.toContain('private')
	expect((await db.load('a.md', () => {})).conversations).toEqual({})
})
it('ignores a stale local draft if its message already committed before a crash', () => {
	const m = hydrate('a.md', [thread], [], 'a')
	const t = { ...m.conversations.one, draftMessageId: 'Reply' }
	const next = hydrate(
		'a.md',
		[thread],
		[
			{
				thread: t,
				message: { ...m.messages.Reply, sentAt: undefined },
				attachments: [],
				annotations: [],
			},
		],
		'a'
	)
	expect(next.conversations.one.draftMessageId).toBeUndefined()
	expect(next.messages.Reply.sentAt).toBeTruthy()
})

it('recovers overlapping draft quotes, retries annotation-only sends and ignores obsolete drafts', async () => {
	const init = hydrate('a.md', [thread], [], 'a')
	let fail = true
	const backend = {
		local() {},
		async save() {
			if (fail) throw Error('offline')
		},
		onError() {},
	}
	const s = new Session(init, backend)
	const a = {
		id: 'a',
		sourceMessageId: 'Question',
		sourceRevision: 0,
		range: { start: 0, end: 4 },
		quote: 'Ques',
		prefix: '',
		suffix: 'tion',
		comment: '',
	}
	const action = {
		type: 'Excerpt',
		id: 'one',
		messageId: 'draft',
		now: 'now',
		annotation: a,
	} as const
	s.dispatch(action)
	s.dispatch({
		...action,
		annotation: { ...a, id: 'b', range: { start: 2, end: 6 }, quote: 'esti' },
	})
	s.dispatch({ ...action, annotation: { ...a, comment: '**updated**' } })
	const local = localDrafts(s.snapshot())
	const disk = serialize(s.snapshot(), 'one')
	expect(disk.annotations).toEqual([])
	const restored = new Session(hydrate('a.md', [disk], local, 'a'), backend)
	const send = { type: 'Send', id: 'one', now: 'later' } as const
	restored.dispatch(send)
	await restored.settled()
	expect(localDrafts(restored.snapshot())[0].annotations.map((n) => n.comment)).toEqual([
		'**updated**',
		'',
	])
	fail = false
	restored.dispatch(send)
	await restored.settled()
	const stored = serialize(restored.snapshot(), 'one')
	const reloaded = hydrate('a.md', [stored], local, 'a')
	expect(localDrafts(reloaded)).toEqual([])
	expect(reloaded.messages.draft.annotationIds).toEqual(['a', 'b'])
	expect(reloaded.annotations.a).toMatchObject({ comment: '**updated**', replyMessageId: 'draft' })
	s.dispatch({ ...action, remove: true })
	expect(localDrafts(s.snapshot())[0].annotations.map((n) => n.id)).toEqual(['b'])
	s.dispatch({ ...action, annotation: { ...a, id: 'b' }, remove: true })
	expect(localDrafts(s.snapshot())).toEqual([])
	expect(s.snapshot().annotations).toEqual({})
})
it('reanchors a moved excerpt only if its text or surrounding context is unique', async () => {
	const { locate } = await import('src/plugin/conversations/locatePassage')
	const item = {
		quote: 'job',
		prefix: 'first ',
		suffix: '.',
		range: { start: 0, end: 3 },
		sourceRevision: 1,
	}
	expect(locate(item, 'job and job', 1)).toBe(0)
	expect(locate(item, 'next job', 2)).toBe(5)
	expect(locate(item, 'first job. Next job.', 2)).toBe(6)
	expect(locate(item, 'job and job', 2)).toBeUndefined()
	expect(locate(item, 'removed', 2)).toBeUndefined()
})
