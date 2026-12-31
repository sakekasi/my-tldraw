import { EditorState } from '@codemirror/state'
import { expect, it } from 'vitest'
import { decorations, language } from 'src/plugin/conversations/LivePreview'
function hidden(doc: string, cursor?: number) {
	const state = EditorState.create({
		doc,
		extensions: [language],
		selection: { anchor: cursor ?? 0 },
	})
	const result: string[] = []
	decorations(state, cursor !== undefined).between(0, doc.length, (from, to, d) => {
		if (from < to && !d.spec.class) result.push(doc.slice(from, to))
	})
	return result
}
it('reveals only the active Markdown delimiters', () => {
	const body = '**bold** and *italic*'
	expect(hidden(body)).toEqual(['**', '**', '*', '*'])
	expect(hidden(body, 3)).toEqual(['*', '*'])
	expect(hidden(body, 17)).toEqual(['**', '**'])
})
it('leaves incomplete syntax editable', () => expect(hidden('**unfinished')).toEqual([]))
it('reveals a link destination on focus', () => {
	const text = '[notes](https://example.com)'
	expect(hidden(text)).toEqual(['[', '](https://example.com)'])
	expect(hidden(text, 2)).toEqual([])
})
it('keeps formatting literal inside a fence', () => {
	const body = '```ts\n**literal**\n```'
	expect(hidden(body)).toEqual([body])
	expect(hidden(body, 8)).toEqual([])
})
it('shows list markers as source only on the edited line', () => {
	expect(hidden('- [x] test\n- next', 4)).toEqual(['- '])
})
it('shows a table as a block until edited', () => {
	const body = '| A | B |\n|---|---|\n| 1 | 2 |'
	expect(hidden(body)).toEqual([body])
	expect(hidden(body, 3)).toEqual([])
})

it('keeps the reply placeholder full height and only compresses internal blank lines', () => {
	function gaps(doc: string) {
		const state = EditorState.create({ doc, extensions: [language] })
		const positions: number[] = []
		decorations(state, false).between(0, doc.length, (from, _, decoration) => {
			if (decoration.spec.class === 'draft-gap') positions.push(from)
		})
		return positions
	}
	expect(gaps('')).toEqual([])
	expect(gaps('\na\n\nb\n')).toEqual([3])
})
