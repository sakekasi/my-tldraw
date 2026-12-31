import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { syntaxTree } from '@codemirror/language'
import { EditorState, StateEffect, StateField, type Range } from '@codemirror/state'
import { Decoration, EditorView, WidgetType } from '@codemirror/view'
import * as React from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MarkdownBody } from './MarkdownMessage'

export const language = markdown({ base: markdownLanguage })
const focus = StateEffect.define<boolean>()
class Glyph extends WidgetType {
	constructor(readonly value: string) {
		super()
	}
	eq(other: Glyph) {
		return this.value === other.value
	}
	toDOM(view: EditorView) {
		const span = view.dom.ownerDocument.createElement('span')
		span.className = 'draft-marker'
		if (this.value === '☐' || this.value === '☑') {
			const box = view.dom.ownerDocument.createElement('input')
			box.type = 'checkbox'
			box.disabled = true
			box.checked = this.value === '☑'
			span.append(box)
		} else span.textContent = this.value
		return span
	}
	ignoreEvent() {
		return false
	}
}

// Reuse the sent-message renderer for blocks that change height or span lines.
class Block extends WidgetType {
	private root?: Root
	constructor(
		readonly body: string,
		readonly from: number
	) {
		super()
	}
	eq(other: Block) {
		return this.body === other.body && this.from === other.from
	}
	toDOM(view: EditorView) {
		const el = view.dom.ownerDocument.createElement('div')
		el.className = 'draft-block'
		this.root = createRoot(el)
		this.root.render(<MarkdownBody body={this.body} />)
		el.onmousedown = (e) => {
			if ((e.target as Element).closest('button')) return
			e.preventDefault()
			view.dispatch({ selection: { anchor: this.from } })
			view.focus()
		}
		return el
	}
	destroy() {
		const root = this.root
		queueMicrotask(() => root?.unmount())
	}
}
const styles: Record<string, string> = {
	StrongEmphasis: 'strong',
	Emphasis: 'em',
	Strikethrough: 'strike',
	InlineCode: 'code',
	Link: 'link',
}
export function decorations(state: EditorState, focused: boolean) {
	const ranges: Range<Decoration>[] = []
	const selection = state.selection.main
	const editing = (from: number, to: number) =>
		focused && selection.from <= to && selection.to >= from
	function mark(from: number, to: number, style: string) {
		if (from < to) ranges.push(Decoration.mark({ class: 'draft-' + style }).range(from, to))
	}
	function hide(from: number, to: number, value?: string) {
		if (from < to)
			ranges.push(
				Decoration.replace({ widget: value ? new Glyph(value) : undefined }).range(from, to)
			)
	}
	syntaxTree(state).iterate({
		enter(ref) {
			const { name, from, to, node } = ref
			const line = state.doc.lineAt(from)
			const active = editing(from, to)
			if (name === 'FencedCode' || name === 'Table') {
				if (!active)
					ranges.push(
						Decoration.replace({
							block: true,
							widget: new Block(state.sliceDoc(from, to), from),
						}).range(from, to)
					)
				else mark(from, to, 'source')
				return false
			}
			if (/^ATXHeading/.test(name)) {
				mark(from, to, 'h' + name.slice(-1))
				if (!active) hide(from, Math.min(to, (node.firstChild?.to ?? from) + 1))
			}
			if (styles[name]) {
				mark(from, to, styles[name])
				if (!active) {
					if (name === 'Link') {
						const parts = node.getChildren('LinkMark')
						if (parts.length >= 2 && state.doc.lineAt(to).number === line.number) {
							hide(from, parts[0].to)
							hide(parts[1].from, to)
						}
					} else {
						for (const child of node.getChildren(
							name === 'InlineCode'
								? 'CodeMark'
								: name === 'Strikethrough'
									? 'StrikethroughMark'
									: 'EmphasisMark'
						))
							hide(child.from, child.to)
					}
				}
			}
			if (name === 'QuoteMark') {
				ranges.push(Decoration.line({ class: 'draft-quote' }).range(line.from))
				if (!editing(line.from, line.to)) hide(from, Math.min(to + 1, line.to))
			}
			if (name === 'ListMark' && !editing(line.from, line.to)) {
				const task = node.parent?.getChild('Task')?.getChild('TaskMarker')
				let depth = 0
				for (let parent = node.parent; parent; parent = parent.parent)
					if (parent.name === 'ListItem') depth++
				const bullet = node.parent?.parent?.name === 'BulletList'
				const marker = task
					? state.sliceDoc(task.from, task.to) === '[ ]'
						? '☐'
						: '☑'
					: bullet
						? depth > 1
							? '◦'
							: '•'
						: state.sliceDoc(from, to)
				const indent = depth * 1.65
				ranges.push(
					Decoration.line({ attributes: { style: 'padding-left:' + indent + 'em' } }).range(
						line.from
					)
				)
				const start = state.sliceDoc(line.from, from).trim() ? from : line.from
				hide(start, Math.min((task?.to ?? to) + 1, line.to), marker)
			}
		},
	})
	for (let i = 1; i <= state.doc.lines; i++) {
		const line = state.doc.line(i)
		if (!line.length && !editing(line.from, line.to))
			ranges.push(Decoration.line({ class: 'draft-gap' }).range(line.from))
	}
	return Decoration.set(ranges, true)
}
const preview = StateField.define({
	create(state) {
		return { focused: false, marks: decorations(state, false) }
	},
	update(value, tr) {
		let focused = value.focused
		for (const effect of tr.effects) if (effect.is(focus)) focused = effect.value
		if (
			focused === value.focused &&
			!tr.docChanged &&
			!tr.selection &&
			syntaxTree(tr.state) === syntaxTree(tr.startState)
		)
			return value
		return { focused, marks: decorations(tr.state, focused) }
	},
	provide: (field) => EditorView.decorations.from(field, (v) => v.marks),
})
export const livePreview = [
	language,
	preview,
	EditorView.focusChangeEffect.of((_, active) => focus.of(active)),
]
