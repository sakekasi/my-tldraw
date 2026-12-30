import type { TLShapeId } from 'tldraw'
import type { Conversation } from './model'

type DrawingId = number
export type EditorId = number
type Load = 'idle' | 'loading' | 'ready' | 'failed'
type Drawing = { id: DrawingId; path: string; editors: EditorId[]; load: Load }
export type Workspace = {
	drawings: Drawing[]
	selected?: DrawingId
	activeEditor?: EditorId
	nextId: number
}
export const initialWorkspace: Workspace = { drawings: [], nextId: 1 }

export type Action =
	| { type: 'DrawingsChanged'; tabs: string[]; editors: { id: EditorId; path: string }[] }
	| { type: 'RecentEditorMounted'; editor: EditorId }
	| { type: 'ShapeDeleted'; editor: EditorId; shapeId: TLShapeId; now: string }
	| { type: 'TogglePins' }
	| { type: 'ShowSidebar'; threadId?: string }
	| { type: 'DrawingFocused'; editor: EditorId }
	| { type: 'DrawingPicked'; path: string }
	| { type: 'FocusLost' | 'RetryRequested' }
	| { type: 'SessionReady' | 'SessionFailed'; id: DrawingId }
	| { type: 'DrawingRenamed'; old: string; path: string }
	| { type: 'DrawingDeleted'; path: string }
	| { type: 'NavigateRequested'; id: DrawingId; thread: Conversation; candidates: EditorId[] }

export type Effect =
	| { type: 'RevealSidebar' }
	| { type: 'ShowThread'; id: DrawingId; threadId?: string }
	| { type: 'TogglePins'; id: DrawingId }
	| { type: 'ResolveDeleted'; id: DrawingId; shapeId: TLShapeId; now: string }
	| { type: 'EnsureSession'; id: DrawingId; path: string }
	| { type: 'ReleaseWhenSettled'; id: DrawingId; path: string }
	| { type: 'ClosePopover'; id: DrawingId }
	| { type: 'MoveStorage'; id?: DrawingId; old: string; path: string }
	| { type: 'CenterOn'; editor: EditorId; thread: Conversation }

type Result = [Workspace, Effect[]]
export function selected(m: Workspace) {
	return m.drawings.find((d) => d.id === m.selected)
}
export function forEditor(m: Workspace, id?: EditorId) {
	return m.drawings.find((d) => id !== undefined && d.editors.includes(id))
}

function byPath(a: Drawing, b: Drawing) {
	return a.path.localeCompare(b.path)
}
function load(d: Drawing, effects: Effect[]): Drawing {
	effects.push({ type: 'EnsureSession', id: d.id, path: d.path })
	return { ...d, load: 'loading' }
}
function replace(m: Workspace, d: Drawing): Workspace {
	return { ...m, drawings: m.drawings.map((old) => (old.id === d.id ? d : old)) }
}

function reconcile(m: Workspace, drawings: Drawing[], nextId: number): Result {
	const effects: Effect[] = []
	const active = m.activeEditor
	const retained = new Set(drawings.map((d) => d.id))
	for (const d of m.drawings) {
		if (!retained.has(d.id)) {
			effects.push(
				{ type: 'ClosePopover', id: d.id },
				{ type: 'ReleaseWhenSettled', id: d.id, path: d.path }
			)
		} else if (
			active !== undefined &&
			d.editors.includes(active) &&
			!drawings.some((n) => n.editors.includes(active))
		) {
			effects.push({ type: 'ClosePopover', id: d.id })
		}
	}
	const next = {
		...m,
		nextId,
		drawings: drawings
			.map((d) => (d.editors.length && d.load === 'idle' ? load(d, effects) : d))
			.sort(byPath),
	}
	if (!selected(next)) next.selected = undefined
	if (!forEditor(next, m.activeEditor)) next.activeEditor = undefined
	return [next, effects]
}

// Each open file owns a session, including its current thread and drafts.
// A new ID on reopen isolates late completions. Only failed loads can retry.
export function updateWorkspace(m: Workspace, a: Action): Result {
	const effects: Effect[] = []
	switch (a.type) {
		case 'DrawingsChanged': {
			let nextId = m.nextId
			const paths = new Set([...a.tabs, ...a.editors.map((e) => e.path)])
			const previous = new Map(m.drawings.map((d) => [d.path, d]))
			const drawings = Array.from(paths, (path) => {
				const old = previous.get(path)
				return {
					id: old?.id ?? nextId++,
					path,
					load: old?.load ?? 'idle',
					editors: a.editors.filter((e) => e.path === path).map((e) => e.id),
				}
			})
			return reconcile(m, drawings, nextId)
		}
		case 'DrawingDeleted':
			return reconcile(
				m,
				m.drawings.filter((d) => d.path !== a.path),
				m.nextId
			)
		case 'DrawingRenamed': {
			const d = m.drawings.find((d) => d.path === a.old)
			effects.push({ type: 'MoveStorage', id: d?.id, old: a.old, path: a.path })
			if (!d) return [m, effects]
			const next = replace(m, { ...d, path: a.path })
			next.drawings.sort(byPath)
			return [next, effects]
		}
		case 'RecentEditorMounted':
			return m.selected !== undefined
				? [m, []]
				: updateWorkspace(m, { type: 'DrawingFocused', editor: a.editor })
		case 'ShapeDeleted': {
			const d = forEditor(m, a.editor)
			return [m, d ? [{ type: 'ResolveDeleted', id: d.id, shapeId: a.shapeId, now: a.now }] : []]
		}
		case 'TogglePins': {
			const d = forEditor(m, m.activeEditor)
			return [m, d?.load === 'ready' ? [{ type: 'TogglePins', id: d.id }] : []]
		}
		case 'ShowSidebar': {
			const d = selected(m)
			if (d?.load === 'ready') effects.push({ type: 'ShowThread', id: d.id, threadId: a.threadId })
			effects.push({ type: 'RevealSidebar' })
			return [m, effects]
		}
		case 'FocusLost':
			return [m, []]
		case 'DrawingPicked':
		case 'DrawingFocused': {
			const d =
				a.type === 'DrawingPicked'
					? m.drawings.find((d) => d.path === a.path)
					: forEditor(m, a.editor)
			if (!d) return [m, []]
			const activeEditor = a.type === 'DrawingFocused' ? a.editor : m.activeEditor
			if (d.id === m.selected && activeEditor === m.activeEditor) return [m, []]
			if (m.selected !== undefined) effects.push({ type: 'ClosePopover', id: m.selected })
			const next = { ...m, selected: d.id, activeEditor }
			return [d.load === 'idle' ? replace(next, load(d, effects)) : next, effects]
		}
		case 'RetryRequested': {
			const d = selected(m)
			return d?.load === 'failed' ? [replace(m, load(d, effects)), effects] : [m, []]
		}
		case 'SessionReady':
		case 'SessionFailed': {
			const d = m.drawings.find((d) => d.id === a.id)
			if (d?.load !== 'loading') return [m, []]
			return [replace(m, { ...d, load: a.type === 'SessionReady' ? 'ready' : 'failed' }), []]
		}
		case 'NavigateRequested': {
			const d = selected(m)
			if (!d || d.id !== a.id || d.load !== 'ready') return [m, []]
			const eligible = d.editors.filter((id) => a.candidates.includes(id))
			const editor =
				m.activeEditor !== undefined && eligible.includes(m.activeEditor)
					? m.activeEditor
					: eligible[0]
			return [m, editor === undefined ? [] : [{ type: 'CenterOn', editor, thread: a.thread }]]
		}
	}
}
