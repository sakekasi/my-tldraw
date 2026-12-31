import './chat-typography.css'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { EditorState } from '@codemirror/state'
import { EditorView, keymap, placeholder } from '@codemirror/view'
import * as React from 'react'
import './composer.css'
import { livePreview } from './LivePreview'

export type MarkdownEditorProps = {
	label?: string
	allowEmpty?: boolean
	value: string
	onChange?: (body: string) => void
	onSend?: (body: string) => void
	placeholder?: string
	autoFocus?: boolean
	sendOnEnter?: boolean
}
export function MarkdownEditor(props: MarkdownEditorProps) {
	const host = React.useRef<HTMLDivElement>(null)
	const view = React.useRef<EditorView | null>(null)
	const latest = React.useRef(props)
	latest.current = props
	const editable = !!props.onChange
	const hint = props.placeholder ?? 'Reply…'
	const focus = React.useRef(props.autoFocus)
	React.useLayoutEffect(() => {
		function submit(view: EditorView) {
			if (view.composing || !latest.current.onSend) return false
			const body = view.state.doc.toString()
			if (body.trim() || latest.current.allowEmpty) latest.current.onSend(body)
			return true
		}
		const editor = new EditorView({
			parent: host.current!,
			doc: latest.current.value,
			extensions: [
				EditorState.readOnly.of(!editable),
				EditorView.editable.of(editable),
				EditorView.contentAttributes.of({
					'aria-label': props.label ?? 'Markdown draft',
					'aria-multiline': 'true',
				}),
				placeholder(hint),
				EditorView.lineWrapping,
				history(),
				keymap.of([
					{
						key: 'Enter',
						run(view) {
							if (
								!latest.current.sendOnEnter ||
								view.dom.ownerDocument.defaultView?.matchMedia('(pointer: coarse)').matches
							)
								return false
							return submit(view)
						},
					},
					{
						key: 'Mod-Enter',
						run: submit,
					},
				]),
				livePreview,
				keymap.of([...historyKeymap, ...defaultKeymap]),
				EditorView.updateListener.of((update) => {
					if (update.docChanged) {
						const body = update.state.doc.toString()
						if (latest.current.value !== body) latest.current.onChange?.(body)
					}
				}),
			],
		})
		view.current = editor
		if (editable && focus.current && !editor.dom.closest('fieldset[disabled]')) editor.focus()
		return () => {
			if (editable) focus.current = editor.hasFocus
			editor.destroy()
			view.current = null
		}
	}, [editable, hint, props.label])
	React.useLayoutEffect(() => {
		const editor = view.current
		if (editor && editor.state.doc.toString() !== props.value)
			editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: props.value } })
	}, [props.value])
	return <div ref={host} />
}
