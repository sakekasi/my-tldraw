import { Plugin } from 'obsidian'
import type { Editor } from 'tldraw'
import { VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY } from '../utils/constants'
import type { Conversation } from './model'
import { position } from './position'
import type { Action, EditorId, Effect } from './workspace'

export const viewType = 'tldraw-conversations'

export class WorkspaceHost {
	private editors = new Map<Editor, { id: EditorId; path: string }>()
	private nextId = 1
	private started = false
	constructor(
		private plugin: Plugin,
		private dispatch: (a: Action) => void
	) {}
	id(editor: Editor) {
		return this.editors.get(editor)?.id
	}
	private tabs() {
		const tabs: string[] = []
		for (const type of [VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY]) {
			for (const leaf of this.plugin.app.workspace.getLeavesOfType(type)) {
				const file = leaf.getViewState().state?.file
				if (typeof file === 'string') tabs.push(file)
			}
		}
		this.dispatch({
			type: 'DrawingsChanged',
			tabs,
			editors: Array.from(this.editors.values(), (e) => ({ ...e })),
		})
	}
	start() {
		this.started = true
		this.tabs()
		this.focus(true)
		const { workspace, vault } = this.plugin.app
		this.plugin.registerEvent(workspace.on('active-leaf-change', () => this.focus()))
		this.plugin.registerEvent(workspace.on('layout-change', () => this.tabs()))
		this.plugin.registerEvent(
			vault.on('delete', (file) => {
				for (const [editor, e] of this.editors)
					if (e.path === file.path) this.editors.delete(editor)
				this.dispatch({ type: 'DrawingDeleted', path: file.path })
			})
		)
		this.plugin.registerEvent(
			vault.on('rename', (file, old) => {
				if (!/\.(md|tldr|tldraw)$/i.test(old)) return
				for (const e of this.editors.values()) if (e.path === old) e.path = file.path
				this.dispatch({ type: 'DrawingRenamed', old, path: file.path })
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
		const leaf = dock ? (initial ? w.getMostRecentLeaf(w.rootSplit) : null) : active
		for (const [editor, e] of this.editors)
			if (leaf?.view.containerEl.contains(editor.getContainer()))
				return this.dispatch({ type: 'DrawingFocused', editor: e.id })
		this.dispatch({ type: 'FocusLost' })
	}
	register(editor: Editor, path: string) {
		const id = this.nextId++
		this.editors.set(editor, { id, path })
		const container = editor.getContainer()
		const focus = () => this.dispatch({ type: 'DrawingFocused', editor: id })
		container.addEventListener('pointerdown', focus, true)
		container.addEventListener('focusin', focus, true)
		if (this.started) {
			this.tabs()
			const w = this.plugin.app.workspace
			if (w.activeLeaf?.view.containerEl.contains(container)) focus()
			else if (w.getMostRecentLeaf(w.rootSplit)?.view.containerEl.contains(container))
				this.dispatch({ type: 'RecentEditorMounted', editor: id })
		}
		const stop = editor.store.listen(
			({ changes }) => {
				for (const record of Object.values(changes.removed))
					if (record.typeName === 'shape')
						this.dispatch({
							type: 'ShapeDeleted',
							editor: id,
							shapeId: record.id,
							now: new Date().toISOString(),
						})
			},
			{ scope: 'document', source: 'user' }
		)
		return () => {
			stop()
			container.removeEventListener('pointerdown', focus, true)
			container.removeEventListener('focusin', focus, true)
			this.editors.delete(editor)
			if (this.started) this.tabs()
		}
	}
	navigate(id: number, thread: Conversation) {
		const candidates: EditorId[] = []
		for (const [editor, e] of this.editors)
			if (editor.getPages().some((p) => p.id === thread.pageId)) candidates.push(e.id)
		this.dispatch({ type: 'NavigateRequested', id, thread, candidates })
	}
	center(e: Extract<Effect, { type: 'CenterOn' }>) {
		for (const [editor, handle] of this.editors)
			if (handle.id === e.editor) {
				editor.setCurrentPage(e.thread.pageId)
				const point = position(editor, e.thread)
				if (point) editor.centerOnPoint(point)
			}
	}
	async reveal() {
		const w = this.plugin.app.workspace
		const leaf = w.getLeavesOfType(viewType)[0] ?? w.getRightLeaf(false)
		if (!leaf) return
		if (leaf.view.getViewType() !== viewType) await leaf.setViewState({ type: viewType })
		await w.revealLeaf(leaf)
	}
}
