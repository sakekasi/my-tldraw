import type { Plugin } from 'obsidian'
import { Notice } from 'obsidian'
import { Editor, StateNode, TLPointerEventInfo } from 'tldraw'
import { VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY } from '../utils/constants'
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
	selectedPath?: string
	private lastDetail = new Map<string, string>()
	private loadError?: string
	get selectedSession() {
		return this.selectedPath ? this.sessions.get(this.selectedPath) : undefined
	}
	get failed() {
		return !!this.selectedPath && this.selectedPath === this.loadError
	}
	drawings() {
		const paths = new Set(this.editors.values())
		// Restored background tabs may not have mounted an editor yet.
		for (const type of [VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY]) {
			for (const leaf of this.plugin.app.workspace.getLeavesOfType(type)) {
				const file = leaf.getViewState().state?.file
				if (typeof file === 'string') paths.add(file)
			}
		}
		return [...paths].sort((a, b) => a.localeCompare(b))
	}
	private tabsChanged() {
		const path = this.selectedPath
		if (path && !this.drawings().includes(path)) {
			this.selectedPath = undefined
			this.loadError = undefined
			this.release(path)
		}
		this.notify()
	}
	selectDrawing(action: { type: 'DrawingFocused' | 'DrawingPicked'; path: string }) {
		const old = this.selectedPath
		if (old === action.path && !this.failed) return
		this.selectedPath = action.path
		this.loadError = undefined
		if (old) this.release(old)
		this.notify()
		if (this.ready) this.open(action.path)
	}
	private focusEditor(editor: Editor) {
		const path = this.editors.get(editor)
		if (!path) return
		if (this.active !== editor) this.session()?.view({ popup: undefined })
		this.active = editor
		this.selectDrawing({ type: 'DrawingFocused', path })
	}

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
				const detail = this.lastDetail.get(path)
				if (detail && model.conversations[detail]) model.ui.detail = detail
				this.lastDetail.delete(path)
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
					(t) => this.navigate(t, model.drawing.id)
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
				if (
					this.selectedPath === path ||
					this.sessions.get(path) !== session ||
					[...this.editors.values()].includes(path)
				)
					return
				const detail = session.snapshot().ui.detail
				if (detail) this.lastDetail.set(path, detail)
				this.sessions.delete(path)
			})
	}
	private open(path: string) {
		void this.load(path)
			.then(() => this.release(path))
			.catch((error) => {
				console.error(error)
				if (this.selectedPath === path) {
					this.loadError = path
					this.notify()
				}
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
		this.focus(true)
		if (this.selectedPath) this.open(this.selectedPath)
		for (const path of this.editors.values()) this.open(path)
		const { workspace, vault } = this.plugin.app
		this.plugin.registerEvent(workspace.on('active-leaf-change', () => this.focus()))
		this.plugin.registerEvent(workspace.on('layout-change', () => this.tabsChanged()))
		this.plugin.registerEvent(
			vault.on('delete', (file) => {
				if (this.selectedPath === file.path) {
					this.selectedPath = undefined
					this.release(file.path)
				}
				this.lastDetail.delete(file.path)
				this.notify()
			})
		)
		this.plugin.registerEvent(
			vault.on('rename', (file, old) => {
				if (!/\.(md|tldr|tldraw)$/i.test(old) && !this.sessions.has(old)) return
				const path = file.path
				void this.load(old)
					.then(async (session) => {
						for (const [editor, p] of this.editors) if (p === old) this.editors.set(editor, path)
						if (this.selectedPath === old) this.selectedPath = path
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
	focus(initial = false) {
		const w = this.plugin.app.workspace
		const active = w.activeLeaf
		const root = active?.getRoot()
		const dock =
			!active ||
			root === w.leftSplit ||
			root === w.rightSplit ||
			active.view.getViewType() === viewType
		if (dock && !initial) return
		const leaf = dock ? w.getMostRecentLeaf(w.rootSplit) : active
		const editor = [...this.editors.keys()].find((e) =>
			leaf?.view.containerEl.contains(e.getContainer())
		)
		if (editor) this.focusEditor(editor)
	}
	register(editor: Editor, path: string) {
		this.editors.set(editor, path)
		if (this.ready) this.open(path)
		const container = editor.getContainer()
		const focus = () => this.focusEditor(editor)
		// A click on the already active canvas does not cause an Obsidian tab event.
		container.addEventListener('pointerdown', focus, true)
		container.addEventListener('focusin', focus, true)
		const w = this.plugin.app.workspace
		if (
			w.activeLeaf?.view.containerEl.contains(container) ||
			(!this.selectedPath && w.getMostRecentLeaf(w.rootSplit)?.view.containerEl.contains(container))
		)
			focus()
		this.notify()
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
			container.removeEventListener('pointerdown', focus, true)
			container.removeEventListener('focusin', focus, true)
			const old = this.editors.get(editor)
			if (this.active === editor) {
				this.session()?.view({ popup: undefined })
				this.active = undefined
			}
			this.editors.delete(editor)
			if (old) this.release(old)
			this.tabsChanged()
		}
	}
	navigate(t: Conversation, drawingId: string) {
		if (this.selectedSession?.snapshot().drawing.id !== drawingId) return
		const editor =
			this.active && this.editors.get(this.active) === this.selectedPath
				? this.active
				: [...this.editors.keys()].find((e) => this.editors.get(e) === this.selectedPath)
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
		this.selectedSession?.view({ detail: id, popup: undefined })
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
