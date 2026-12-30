import type { Plugin } from 'obsidian'
import { expect, it, vi } from 'vitest'
import { Conversations } from 'src/plugin/conversations/controller'
import { initialWorkspace, updateWorkspace } from 'src/plugin/conversations/workspace'

vi.mock('obsidian', () => ({ Notice: class {} }))
vi.mock('tldraw', () => ({ StateNode: class {} }))

const a = { id: 'a', vaultPath: 'A.md' }
const b = { id: 'b', vaultPath: 'B.tldr' }
const [open] = updateWorkspace(initialWorkspace, { type: 'DrawingsChanged', drawings: [a, b] })
const [focused] = updateWorkspace(open, { type: 'DrawingFocused', id: 'a' })

it('keeps manual selection on focus loss and ignores old loads when the same canvas regains focus', () => {
	const [picked, effects] = updateWorkspace(focused, { type: 'DrawingPicked', id: 'b' })
	expect(effects).toEqual([
		{ type: 'ClosePopover', id: 'a' },
		{ type: 'EnsureSession', id: 'b', requestId: 2 },
	])
	expect(updateWorkspace(picked, { type: 'FocusLost' })).toEqual([picked, []])
	const [again] = updateWorkspace(picked, { type: 'DrawingFocused', id: 'a' })
	expect(updateWorkspace(again, { type: 'DrawingFocused', id: 'a' })).toEqual([again, []])
	expect(updateWorkspace(again, { type: 'SessionReady', id: 'a', requestId: 1 })).toEqual([
		again,
		[],
	])
	expect(
		updateWorkspace(again, { type: 'SessionFailed', id: 'b', requestId: 2, error: 'late' })
	).toEqual([again, []])
	expect(updateWorkspace(again, { type: 'SessionReady', id: 'b', requestId: 3 })).toEqual([
		again,
		[],
	])
})

it('restores a thread after a rename and clears it on return to inbox', () => {
	const [thread] = updateWorkspace(focused, { type: 'ThreadChanged', id: 'a', threadId: 'one' })
	const [renamed] = updateWorkspace(thread, {
		type: 'DrawingsChanged',
		drawings: [{ ...a, vaultPath: 'new.md' }, b],
	})
	const [ready, effects] = updateWorkspace(renamed, { type: 'SessionReady', id: 'a', requestId: 1 })
	expect(effects).toEqual([{ type: 'RestoreThread', id: 'a', threadId: 'one' }])
	expect(updateWorkspace(ready, { type: 'ThreadChanged', id: 'a' })[0].lastThread).toEqual({})
})

it('only retries failed loads and assigns a fresh request', () => {
	expect(updateWorkspace(focused, { type: 'RetryRequested' })).toEqual([focused, []])
	const [failed] = updateWorkspace(focused, {
		type: 'SessionFailed',
		id: 'a',
		requestId: 1,
		error: 'offline',
	})
	expect(failed.load).toEqual({ kind: 'failed', error: 'offline' })
	expect(updateWorkspace(failed, { type: 'RetryRequested' })[1]).toEqual([
		{ type: 'EnsureSession', id: 'a', requestId: 2 },
	])
})

it('limits the picker to distinct open drawing tabs, including deferred leaves', () => {
	const tabs = ['A.md', 'A.md', 'B.tldr']
	const events = new Map<string, () => void>()
	const workspace = {
		on: (name: string, fn: () => void) => events.set(name, fn),
		getMostRecentLeaf: () => null,
		getLeavesOfType: (type: string) =>
			type === 'tldraw-view'
				? tabs.map((file) => ({ getViewState: () => ({ state: { file } }) }))
				: [],
	}
	const vault = { on: vi.fn(), getFiles: vi.fn(() => [{ path: 'Closed.tldr', extension: 'tldr' }]) }
	const controller = new Conversations({
		app: { workspace, vault },
		registerEvent: vi.fn(),
	} as unknown as Plugin)
	controller.start()
	expect(vault.getFiles).not.toHaveBeenCalled()
	const drawings = Object.values(controller.workspace.drawings)
	expect(drawings.map((d) => d.vaultPath)).toEqual(['A.md', 'B.tldr'])
	vi.spyOn(controller.storage, 'load').mockReturnValue(new Promise(() => {}))
	controller.dispatch({ type: 'DrawingPicked', id: drawings[0].id })
	tabs.shift()
	events.get('layout-change')!()
	expect(controller.selectedPath).toBe('A.md')
	tabs.shift()
	events.get('layout-change')!()
	expect(controller.selectedPath).toBeUndefined()
	expect(controller.workspace.load.kind).toBe('idle')
	expect(Object.values(controller.workspace.drawings)).toEqual([drawings[1]])
})
