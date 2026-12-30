import { expect, it } from 'vitest'
import type { Conversation } from 'src/plugin/conversations/model'
import { initialWorkspace, selected, updateWorkspace as update } from 'src/plugin/conversations/workspace'

const editor = { id: 10, path: 'A.md' }
const [open] = update(initialWorkspace, {
	type: 'DrawingsChanged',
	tabs: ['A.md', 'B.md'],
	editors: [editor],
})
const [focused] = update(open, { type: 'DrawingFocused', editor: 10 })
const a = focused.selected!
const b = open.drawings[1].id
const [picked, effects] = update(focused, { type: 'DrawingPicked', path: 'B.md' })

it('keeps selection on blur, restores it on a same-tab click and ignores background completions for selection', () => {
	expect(effects).toEqual([
		{ type: 'ClosePopover', id: a },
		{ type: 'EnsureSession', id: b, path: 'B.md' },
	])
	expect(update(picked, { type: 'FocusLost' })).toEqual([picked, []])
	expect(update(picked, { type: 'RecentEditorMounted', editor: 10 })).toEqual([picked, []])
	const [back] = update(picked, { type: 'DrawingFocused', editor: 10 })
	const [late] = update(back, { type: 'SessionFailed', id: b })
	expect(selected(late)).toMatchObject({ id: a, load: 'loading' })
	expect(update(late, { type: 'RetryRequested' })).toEqual([late, []])
	expect(update(late, { type: 'DrawingFocused', editor: 10 })).toEqual([late, []])
	expect(update(late, { type: 'DrawingPicked', path: 'Closed.md' })).toEqual([late, []])
})

it('retries only the failed session and coalesces duplicate requests', () => {
	const [failed] = update(picked, { type: 'SessionFailed', id: b })
	const [loading, work] = update(failed, { type: 'RetryRequested' })
	expect(work).toEqual([{ type: 'EnsureSession', id: b, path: 'B.md' }])
	expect(update(loading, { type: 'RetryRequested' })).toEqual([loading, []])
	const [ready] = update(loading, { type: 'SessionReady', id: b })
	expect(update(ready, { type: 'ShowSidebar', threadId: 'one' })[1]).toEqual([
		{ type: 'ShowThread', threadId: 'one', id: b },
		{ type: 'RevealSidebar' },
	])
})

it('keeps the ID across rename and rejects late results after closing and reopening the file', () => {
	const [renamed, move] = update(focused, { type: 'DrawingRenamed', old: 'A.md', path: 'C.md' })
	expect(selected(renamed)).toMatchObject({ id: a, path: 'C.md' })
	expect(move).toEqual([{ type: 'MoveStorage', id: a, old: 'A.md', path: 'C.md' }])
	const [closed, release] = update(renamed, { type: 'DrawingDeleted', path: 'C.md' })
	expect(release).toContainEqual({ type: 'ReleaseWhenSettled', id: a, path: 'C.md' })
	expect(closed.selected).toBeUndefined()
	const [reopened] = update(closed, {
		type: 'DrawingsChanged',
		tabs: [],
		editors: [{ ...editor, path: 'C.md' }],
	})
	expect(reopened.drawings[0].id).not.toBe(a)
	expect(update(reopened, { type: 'SessionReady', id: a })).toEqual([reopened, []])
})

it('targets the active editor only if it belongs to the selected drawing and contains the page', () => {
	const [two] = update(focused, {
		type: 'DrawingsChanged',
		tabs: [],
		editors: [{ id: 11, path: 'A.md' }, editor, { id: 12, path: 'B.md' }],
	})
	const [ready] = update(two, { type: 'SessionReady', id: a })
	const thread = { id: 'thread' } as Conversation
	const navigate = (...candidates: number[]) =>
		update(ready, { type: 'NavigateRequested', id: a, thread, candidates })[1]
	expect(navigate(11, 10)).toEqual([{ type: 'CenterOn', editor: 10, thread }])
	expect(navigate(12, 11)).toEqual([{ type: 'CenterOn', editor: 11, thread }])
	expect(navigate(12)).toEqual([])
	expect(update(ready, { type: 'NavigateRequested', id: b, thread, candidates: [12] })[1]).toEqual(
		[]
	)
})
