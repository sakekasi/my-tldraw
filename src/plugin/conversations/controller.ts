import { Plugin } from 'obsidian'
import type { Editor } from 'tldraw'
import { Sessions } from './sessions'
import { ConversationStorage } from './storage'
import { Action, forEditor, initialWorkspace, updateWorkspace } from './workspace'
import { WorkspaceHost } from './workspaceHost'
export { commentTool } from './commentTool'
export { viewType } from './workspaceHost'

export class Conversations {
	private model = initialWorkspace
	private listeners = new Set<() => void>()
	private host: WorkspaceHost
	private sessions: Sessions
	readonly storage: ConversationStorage

	constructor(plugin: Plugin) {
		this.storage = new ConversationStorage(plugin.app)
		this.host = new WorkspaceHost(plugin, this.dispatch)
		this.sessions = new Sessions(this.storage, this.dispatch, (id, thread) =>
			this.host.navigate(id, thread)
		)
	}

	dispatch = (action: Action) => {
		const [next, effects] = updateWorkspace(this.model, action)
		const changed = this.model !== next
		this.model = next
		for (const effect of effects) {
			if (effect.type === 'CenterOn') this.host.center(effect)
			else if (effect.type === 'RevealSidebar') void this.host.reveal()
			else this.sessions.run(effect)
		}
		if (changed) this.listeners.forEach((fn) => fn())
	}
	snapshot = () => this.model
	subscribe = (fn: () => void) => {
		this.listeners.add(fn)
		return () => {
			this.listeners.delete(fn)
		}
	}
	start() {
		this.host.start()
	}
	register(editor: Editor, path: string) {
		return this.host.register(editor, path)
	}
	session(editor?: Editor) {
		return this.sessions.get(
			forEditor(this.model, editor ? this.host.id(editor) : this.model.activeEditor)?.id
		)
	}
	get selectedSession() {
		return this.sessions.get(this.model.selected)
	}
	toggle() {
		this.dispatch({ type: 'TogglePins' })
	}
	show(threadId?: string) {
		this.dispatch({ type: 'ShowSidebar', threadId })
	}
}
