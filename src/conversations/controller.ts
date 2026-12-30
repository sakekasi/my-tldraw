import type { Plugin } from 'obsidian'
import { Notice } from 'obsidian'
import { Editor, StateNode, TLPointerEventInfo } from 'tldraw'
import { Conversation, Session } from './model'
import { ConversationStorage } from './storage'

export const viewType = 'tldraw-conversations'

import { VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY } from '../utils/constants'
import { position } from './position'
import { initialWorkspace, updateWorkspace, WorkspaceAction, WorkspaceEffect } from './workspace'
export class Conversations {
	editors = new Map<Editor, string>()
	active?: Editor
	private sessions = new Map<string, Session>()
	private loading = new Map<string, Promise<Session>>()
	private ready = false
	private model = initialWorkspace
	get workspace() {
		return this.model
	}
	get selectedPath() {
		const id = this.model.selectedDrawingId
		return id ? this.model.drawings[id]?.vaultPath : undefined
	}
	get selectedSession() {
		return this.model.load.kind === 'ready' && this.selectedPath
			? this.sessions.get(this.selectedPath)
			: undefined
	}
	private drawing(path: string) {
		return Object.values(this.model.drawings).find((d) => d.vaultPath === path)
	}
	private refreshTabs(renamed?: { old: string; path: string }, deleted?: string) {
		const paths = new Set(this.editors.values())
		// Restored background tabs can exist before their editor mounts.
		for (const type of [VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY]) {
			for (const leaf of this.plugin.app.workspace.getLeavesOfType(type)) {
				const file = leaf.getViewState().state?.file
				if (typeof file === 'string') paths.add(file)
			}
		}
		if (deleted) paths.delete(deleted)
		if (renamed && paths.delete(renamed.old)) paths.add(renamed.path)
		const drawings = [...paths]
			.sort((a, b) => a.localeCompare(b))
			.map((vaultPath) => {
				const previous = this.drawing(renamed?.path === vaultPath ? renamed.old : vaultPath)
				return { vaultPath, id: previous?.id ?? crypto.randomUUID() }
			})
		this.dispatch({ type: 'DrawingsChanged', drawings })
	}
	dispatch(action: WorkspaceAction) {
		const previous = this.model
		const [next, effects] = updateWorkspace(previous, action)
		if (next === previous) return
		this.model = next
		for (const effect of effects) {
			const drawing = next.drawings[effect.id] ?? previous.drawings[effect.id]
			this.run(effect, drawing.vaultPath)
		}
		this.notify()
	}
	private run(effect: WorkspaceEffect, path: string) {
		const session = this.sessions.get(path)
		switch (effect.type) {
			case 'ClosePopover':
				session?.view({ popup: undefined, hoveredConversationId: undefined })
				this.release(path)
				break
			case 'RestoreThread': {
				const detail =
					effect.threadId && session?.snapshot().conversations[effect.threadId]
						? effect.threadId
						: undefined
				session?.view({ detail })
				break
			}
			case 'EnsureSession': {
				const { id, requestId } = effect
				void this.load(path).then(
					() => {
						this.dispatch({ type: 'SessionReady', id, requestId })
						this.release(path)
					},
					(error) => {
						console.error(error)
						this.dispatch({
							type: 'SessionFailed',
							id,
							requestId,
							error: 'Could not load canvas conversations',
						})
					}
				)
			}
		}
	}
	private focusEditor(editor: Editor) {
		const path = this.editors.get(editor)
		if (!path) return
		if (this.active !== editor) this.session()?.view({ popup: undefined })
		this.active = editor
		const drawing = this.drawing(path)
		if (drawing) this.dispatch({ type: 'DrawingFocused', id: drawing.id })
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
				session.subscribe(() => {
					const current = session.snapshot()
					const drawing = this.drawing(current.drawing.vaultPath)
					if (drawing && this.sessions.get(drawing.vaultPath) === session)
						this.dispatch({ type: 'ThreadChanged', id: drawing.id, threadId: current.ui.detail })
				})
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
				this.sessions.delete(path)
			})
	}
	private open(path: string) {
		void this.load(path)
			.then(() => this.release(path))
			.catch((error) => {
				console.error(error)
				if (this.selectedPath !== path) new Notice('Could not load canvas conversations')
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
		this.refreshTabs()
		this.focus(true)

		for (const path of this.editors.values()) if (path !== this.selectedPath) this.open(path)
		const { workspace, vault } = this.plugin.app
		this.plugin.registerEvent(workspace.on('active-leaf-change', () => this.focus()))
		this.plugin.registerEvent(workspace.on('layout-change', () => this.refreshTabs()))
		this.plugin.registerEvent(
			vault.on('delete', (file) => {
				for (const [editor, path] of this.editors)
					if (path === file.path) this.editors.delete(editor)
				this.refreshTabs(undefined, file.path)
				this.release(file.path)
			})
		)
		this.plugin.registerEvent(
			vault.on('rename', (file, old) => {
				if (!/\.(md|tldr|tldraw)$/i.test(old) && !this.sessions.has(old)) return
				const path = file.path
				void this.load(old)
					.then(async (session) => {
						for (const [editor, p] of this.editors) if (p === old) this.editors.set(editor, path)

						this.sessions.delete(old)
						this.sessions.set(path, session)
						this.refreshTabs({ old, path })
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
		if (dock && !initial) return this.dispatch({ type: 'FocusLost' })
		const leaf = dock ? w.getMostRecentLeaf(w.rootSplit) : active
		const editor = [...this.editors.keys()].find((e) =>
			leaf?.view.containerEl.contains(e.getContainer())
		)
		if (editor) this.focusEditor(editor)
		else this.dispatch({ type: 'FocusLost' })
	}
	register(editor: Editor, path: string) {
		this.editors.set(editor, path)
		if (this.ready) this.refreshTabs()
		const container = editor.getContainer()
		const focus = () => this.focusEditor(editor)
		// A click on the already active canvas does not cause an Obsidian tab event.
		container.addEventListener('pointerdown', focus, true)
		container.addEventListener('focusin', focus, true)
		const w = this.plugin.app.workspace
		if (
			this.ready &&
			(w.activeLeaf?.view.containerEl.contains(container) ||
				(!this.selectedPath &&
					w.getMostRecentLeaf(w.rootSplit)?.view.containerEl.contains(container)))
		)
			focus()
		if (this.ready && path !== this.selectedPath) this.open(path)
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
			if (this.ready) this.refreshTabs()
			if (old) this.release(old)
			this.notify()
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
