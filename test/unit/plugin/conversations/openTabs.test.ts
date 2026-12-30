import type { Plugin } from 'obsidian'
import { expect, it, vi } from 'vitest'
import { VIEW_TYPE_TLDRAW, VIEW_TYPE_TLDRAW_READ_ONLY } from 'src/plugin/constants'
import { Conversations } from 'src/plugin/conversations/controller'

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
	expect(state.drawings()).toEqual(['A.md', 'B.tldr', 'C.md'])
	expect(vault.getFiles).not.toHaveBeenCalled()
})

it('keeps manual selection through focus loss and clears it on last tab close', () => {
	const { state, tabs, changed } = setup()
	state.selectDrawing({ type: 'DrawingPicked', path: 'A.md' })
	state.focus()
	tabs.set(VIEW_TYPE_TLDRAW, ['A.md', 'B.tldr'])
	changed()
	expect(state.selectedPath).toBe('A.md')
	tabs.set(VIEW_TYPE_TLDRAW, ['B.tldr'])
	changed()
	expect(state.selectedPath).toBeUndefined()
	expect(state.drawings()).toEqual(['B.tldr', 'C.md'])
})
