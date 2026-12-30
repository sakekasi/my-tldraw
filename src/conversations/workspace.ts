// IDs live for the workspace lifetime, including vault renames. Stored drawing IDs
// belong to individual sessions and may be unknown until storage has loaded.
export type Drawing = { id: string; vaultPath: string }
type LoadState =
	| { kind: 'idle' | 'ready' }
	| { kind: 'loading'; requestId: number }
	| { kind: 'failed'; error: string }

export type WorkspaceModel = {
	drawings: Record<string, Drawing>
	selectedDrawingId?: string
	lastThread: Partial<Record<string, string>>
	load: LoadState
	nextRequestId: number
}
export const initialWorkspace: WorkspaceModel = {
	drawings: {},
	lastThread: {},
	load: { kind: 'idle' },
	nextRequestId: 1,
}

export type WorkspaceAction =
	| { type: 'DrawingsChanged'; drawings: Drawing[] }
	| { type: 'DrawingPicked' | 'DrawingFocused'; id: string }
	| { type: 'FocusLost' | 'RetryRequested' }
	| { type: 'ThreadChanged'; id: string; threadId?: string }
	| { type: 'SessionReady'; id: string; requestId: number }
	| { type: 'SessionFailed'; id: string; requestId: number; error: string }

export type WorkspaceEffect =
	| { type: 'EnsureSession'; id: string; requestId: number }
	| { type: 'ClosePopover'; id: string }
	| { type: 'RestoreThread'; id: string; threadId?: string }

type Result = [WorkspaceModel, WorkspaceEffect[]]
function select(m: WorkspaceModel, id: string): Result {
	const requestId = m.nextRequestId
	const effects: WorkspaceEffect[] = []
	if (m.selectedDrawingId && m.selectedDrawingId !== id)
		effects.push({ type: 'ClosePopover', id: m.selectedDrawingId })
	effects.push({ type: 'EnsureSession', id, requestId })
	return [
		{
			...m,
			selectedDrawingId: id,
			nextRequestId: requestId + 1,
			load: { kind: 'loading', requestId },
		},
		effects,
	]
}

export function updateWorkspace(m: WorkspaceModel, a: WorkspaceAction): Result {
	const selected = m.selectedDrawingId
	switch (a.type) {
		case 'DrawingsChanged': {
			const drawings = Object.fromEntries(a.drawings.map((d) => [d.id, d]))
			const lastThread = { ...m.lastThread }
			for (const id of Object.keys(lastThread)) if (!drawings[id]) delete lastThread[id]
			const next = { ...m, drawings, lastThread }
			if (selected && !drawings[selected])
				return [
					{ ...next, selectedDrawingId: undefined, load: { kind: 'idle' } },
					[{ type: 'ClosePopover', id: selected }],
				]
			return [next, []]
		}
		case 'FocusLost':
			return [m, []]
		case 'DrawingFocused':
		case 'DrawingPicked':
			return a.id === selected || !m.drawings[a.id] ? [m, []] : select(m, a.id)
		case 'RetryRequested':
			return selected && m.load.kind === 'failed' ? select(m, selected) : [m, []]
		case 'ThreadChanged': {
			if (!m.drawings[a.id] || m.lastThread[a.id] === a.threadId) return [m, []]
			const lastThread = { ...m.lastThread }
			if (a.threadId) lastThread[a.id] = a.threadId
			else delete lastThread[a.id]
			return [{ ...m, lastThread }, []]
		}
		case 'SessionReady':
		case 'SessionFailed':
			if (selected !== a.id || m.load.kind !== 'loading' || m.load.requestId !== a.requestId)
				return [m, []]
			if (a.type === 'SessionFailed')
				return [{ ...m, load: { kind: 'failed', error: a.error } }, []]
			return [
				{ ...m, load: { kind: 'ready' } },
				[{ type: 'RestoreThread', id: selected, threadId: m.lastThread[selected] }],
			]
	}
}
