import type { Plugin } from 'obsidian'
import { Notice } from 'obsidian'
import { Editor, StateNode, TLPointerEventInfo } from 'tldraw'
import { Conversation, Session } from './model'
import { ConversationStorage } from './storage'

export const viewType = 'tldraw-conversations'

import { position } from './position'
export class Conversations {
	editors = new Map<Editor, string>()
	active?: Editor
	private sessions = new Map<string, Session>()
	private loading = new Map<string, Promise<Session>>()
	private ready = false
	session(editor = this.active) {
		const path = editor && this.editors.get(editor)
		return path ? this.sessions.get(path) : undefined
	}
	private load(path: string) {
		const current = this.sessions.get(path)
		if (current) return Promise.resolve(current)
		const pending = this.loading.get(path)
		if (pending) return pending
		const request = this.storage
			.load(path, (file, error) => {
				console.error(error)
				new Notice('Could not read ' + file)
			})
			.then((model) => {
				const session = new Session(
					model,
					{
						local: (m) => this.storage.local(m),
						save: (m, id) => this.storage.save(m, id),
						onError: (error) => {
							console.error(error)
							new Notice('Conversation could not be saved')
						},
					},
					(t) => this.navigate(t)
				)
				this.sessions.set(path, session)
				this.notify()
				return session
			})
			.finally(() => this.loading.delete(path))
		this.loading.set(path, request)
		return request
	}
	private release(path: string) {
		const session = this.sessions.get(path)
		if (session)
			void session.settled().then(() => {
				if (this.sessions.get(path) === session && ![...this.editors.values()].includes(path))
					this.sessions.delete(path)
			})
	}
	private open(path: string) {
		void this.load(path)
			.then(() => this.release(path))
			.catch((error) => {
				console.error(error)
				new Notice('Could not load canvas conversations')
			})
	}
	storage: ConversationStorage
	private revision = 0
	private listeners = new Set<() => void>()
	subscribe = (fn: () => void) => {
		this.listeners.add(fn)
		return () => {
			this.listeners.delete(fn)
		}
	}
	snapshot = () => this.revision
	notify() {
		this.revision++
		this.listeners.forEach((fn) => fn())
	}
	constructor(readonly plugin: Plugin) {
		this.storage = new ConversationStorage(plugin.app)
	}
	start() {
		this.ready = true
		this.focus()
		for (const path of this.editors.values()) this.open(path)
		const { workspace, vault } = this.plugin.app
		this.plugin.registerEvent(workspace.on('active-leaf-change', () => this.focus()))
		this.plugin.registerEvent(
			vault.on('rename', (file, old) => {
				if (!/\.(md|tldr|tldraw)$/i.test(old) && !this.sessions.has(old)) return
				const path = file.path
				void this.load(old)
					.then(async (session) => {
						for (const [editor, p] of this.editors) if (p === old) this.editors.set(editor, path)
						this.sessions.delete(old)
						this.sessions.set(path, session)
						if (await session.rename(path)) this.storage.clearLocal(old)
						this.release(path)
						this.notify()
					})
					.catch((error) => {
						console.error(error)
						new Notice('Could not move conversations')
					})
			})
		)
	}
	focus() {
		const workspace = this.plugin.app.workspace
		const active = workspace.activeLeaf
		// Sidebar tabs can take focus without changing the drawing in the main workspace.
		const root = active?.getRoot()
		const leaf =
			!active ||
			root === workspace.leftSplit ||
			root === workspace.rightSplit ||
			active.view.getViewType() === viewType
				? workspace.getMostRecentLeaf(workspace.rootSplit)
				: active
		const next = [...this.editors.keys()].find((e) =>
			leaf?.view.containerEl.contains(e.getContainer())
		)
		if (next === this.active) return
		this.session()?.view({ popup: undefined })
		this.active = next
		this.notify()
	}
	register(editor: Editor, path: string) {
		this.editors.set(editor, path)
		if (this.ready) this.open(path)
		this.focus()
		const stop = editor.store.listen(
			({ changes }) => {
				for (const record of Object.values(changes.removed)) {
					if (record.typeName !== 'shape') continue
					const path = this.editors.get(editor)
					if (path)
						void this.load(path).then((session) =>
							session.dispatch({
								type: 'Deleted',
								shapeId: record.id,
								now: new Date().toISOString(),
							})
						)
				}
			},
			{ scope: 'document', source: 'user' }
		)
		return () => {
			stop()
			const old = this.editors.get(editor)
			if (this.active === editor) {
				this.session()?.view({ popup: undefined })
				this.active = undefined
			}
			this.editors.delete(editor)
			this.focus()
			if (old) this.release(old)
			this.notify()
		}
	}
	navigate(t: Conversation) {
		const editor = this.active
		if (!editor?.getPages().some((p) => p.id === t.pageId)) return
		editor.setCurrentPage(t.pageId)
		const point = position(editor, t)
		if (point) editor.centerOnPoint(point)
	}
	toggle() {
		const s = this.session()
		s?.view({ visible: !s.snapshot().ui.visible, popup: undefined })
	}
	async show(id?: string) {
		const w = this.plugin.app.workspace
		const leaf = w.getLeavesOfType(viewType)[0] ?? w.getRightLeaf(false)
		if (!leaf) return
		if (leaf.view.getViewType() !== viewType) await leaf.setViewState({ type: viewType })
		this.session()?.view({ detail: id, popup: undefined })
		await w.revealLeaf(leaf)
	}
	place(editor: Editor, info: TLPointerEventInfo) {
		const filePath = this.editors.get(editor)
		if (!filePath) return
		const point = editor.inputs.getCurrentPagePoint()
		const shape =
			info.target === 'shape' ? info.shape : editor.getShapeAtPoint(point, { hitInside: true })
		const { x, y } = shape ? editor.getPointInShapeSpace(shape, point) : point
		const id = crypto.randomUUID(),
			now = new Date().toISOString()
		const session = this.session(editor)
		if (!session) {
			new Notice('Drawing conversations are still loading')
			return
		}
		session.dispatch({
			type: 'Place',
			thread: {
				id,
				drawingId: session.snapshot().drawing.id,
				pageId: editor.getCurrentPageId(),
				anchor: shape
					? { kind: 'shape', shapeId: shape.id, point: { x, y } }
					: { kind: 'page', point: { x, y } },
				createdAt: now,
				updatedAt: now,
				status: 'open',
				sentMessageIds: [],
			},
		})
	}
}

export function commentTool(state: Conversations) {
	return class CommentTool extends StateNode {
		static override id = 'feedback'
		override onPointerDown(info: TLPointerEventInfo) {
			if (info.button !== 0) return
			state.place(this.editor, info)
			this.editor.setCurrentTool('select')
		}
		override onCancel() {
			this.editor.setCurrentTool('select')
		}
	}
}
