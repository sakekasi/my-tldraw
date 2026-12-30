import type { Plugin } from 'obsidian'
import type { TLPageId } from 'tldraw'
import { expect, it, vi } from 'vitest'
import { VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY } from 'src/plugin/constants'
import { Conversations } from 'src/plugin/conversations/controller'
import { emptyModel } from 'src/plugin/conversations/model'
import { selected } from 'src/plugin/conversations/workspace'

vi.mock('obsidian', () => ({ Notice: class {} }))
vi.mock('tldraw', () => ({ StateNode: class {} }))

function setup() {
	const tabs = new Map([
		[VIEW_TYPE_TLDRAW, ['B.tldr', 'A.md', 'A.md']],
		[VIEW_TYPE_TLDRAW_READ_ONLY, ['C.md']],
		['markdown', ['Note.md']],
	])
	const events = new Map<string, () => void>()
	const workspace = {
		on: (name: string, fn: () => void) => events.set(name, fn),
		getMostRecentLeaf: () => null,
		getLeavesOfType: (type: string) =>
			tabs.get(type)?.map((file) => ({ getViewState: () => ({ state: { file } }) })) ?? [],
	}
	const vault = { on: vi.fn(), getFiles: vi.fn(() => [{ path: 'Closed.tldr', extension: 'tldr' }]) }
	const state = new Conversations({
		app: { workspace, vault },
		registerEvent: vi.fn(),
	} as unknown as Plugin)
	state.start()
	vi.spyOn(state.storage, 'load').mockReturnValue(new Promise(() => {}))
	return { state, tabs, vault, changed: () => events.get('layout-change')!() }
}

it('lists distinct open drawing tabs including deferred and read-only tabs without scanning the vault', () => {
	const { state, vault } = setup()
	expect(state.snapshot().drawings.map((d) => d.path)).toEqual(['A.md', 'B.tldr', 'C.md'])
	expect(vault.getFiles).not.toHaveBeenCalled()
})

it('keeps manual selection through focus loss and clears it on last tab close', () => {
	const { state, tabs, changed } = setup()
	state.dispatch({ type: 'DrawingPicked', path: 'A.md' })
	state.dispatch({ type: 'FocusLost' })
	tabs.set(VIEW_TYPE_TLDRAW, ['A.md', 'B.tldr'])
	changed()
	expect(selected(state.snapshot())?.path).toBe('A.md')
	tabs.set(VIEW_TYPE_TLDRAW, ['B.tldr'])
	changed()
	expect(selected(state.snapshot())?.path).toBeUndefined()
	expect(state.snapshot().drawings.map((d) => d.path)).toEqual(['B.tldr', 'C.md'])
})

it('keeps the same thread and draft when switching back to a loaded session', async () => {
	const { state } = setup()
	vi.mocked(state.storage.load).mockImplementation(async (path) =>
		emptyModel({ id: path, vaultPath: path })
	)
	const pick = (path: string) => state.dispatch({ type: 'DrawingPicked', path })
	pick('A.md')
	await vi.waitFor(() => expect(state.selectedSession).toBeDefined())
	const first = state.selectedSession!
	vi.spyOn(state.storage, 'local').mockImplementation(() => {})
	first.dispatch({
		type: 'Place',
		thread: {
			id: 'one',
			drawingId: 'A.md',
			anchor: { kind: 'page', point: { x: 0, y: 0 } },
			pageId: 'page:one' as TLPageId,
			createdAt: 'now',
			updatedAt: 'now',
			status: 'open',
			sentMessageIds: [],
		},
	})
	first.view({ detail: 'one', popup: 'one' })
	first.dispatch({ type: 'Edit', id: 'one', body: 'draft', messageId: 'draft', now: 'now' })
	pick('B.tldr')
	expect(first.snapshot().ui.popup).toBeUndefined()
	pick('A.md')
	expect(state.selectedSession).toBe(first)
	expect(first.snapshot().ui.detail).toBe('one')
	expect(first.snapshot().messages.draft.body).toBe('draft')
})

it('waits for pending writes before reopening the same path', async () => {
	const { state, tabs, changed } = setup()
	const load = vi
		.mocked(state.storage.load)
		.mockImplementation(async (path) => emptyModel({ id: path, vaultPath: path }))
	const pick = () => state.dispatch({ type: 'DrawingPicked', path: 'A.md' })
	pick()
	await vi.waitFor(() => expect(state.selectedSession).toBeDefined())
	let finish!: () => void
	const pending = new Promise<void>((resolve) => {
		finish = resolve
	})
	const settled = vi.spyOn(state.selectedSession!, 'settled').mockReturnValue(pending)
	tabs.set(VIEW_TYPE_TLDRAW, [])
	changed()
	tabs.set(VIEW_TYPE_TLDRAW, ['A.md'])
	changed()
	pick()
	await vi.waitFor(() => expect(settled).toHaveBeenCalled())
	expect(load).toHaveBeenCalledTimes(1)
	finish()
	await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2))
})
