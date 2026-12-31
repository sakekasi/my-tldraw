import * as React from 'react'
import { Icon } from '../components/atoms/Icon'
import './annotation-controls.css'
import type { Annotation } from './model'

export type AnnotationControlProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
	selected: boolean
}
export function AnnotationPin({
	number,
	selected,
	...props
}: AnnotationControlProps & { number: number }) {
	return (
		<button
			type="button"
			className="annotation-pin"
			aria-label={'Annotation ' + number}
			aria-pressed={selected}
			{...props}
		>
			{number}
		</button>
	)
}
export function AnnotationCard({
	quote,
	onDetach,
	comment,
	selected,
	...props
}: AnnotationControlProps & Pick<Annotation, 'quote' | 'comment'> & { onDetach?: () => void }) {
	const note = comment.trim()
	const excerpt = '“' + quote + '”'
	const card = (
		<button
			type="button"
			className="annotation-card"
			aria-pressed={selected}
			title={note ? note + '\n' + excerpt : quote}
			{...props}
		>
			<Icon path="M5 3h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-3l-4 3-4-3H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 8h8m-8 5h5" />
			<span>
				<span>{note || quote}</span>
				{note && <small>{excerpt}</small>}
			</span>
		</button>
	)
	if (!onDetach) return card
	return (
		<span className="annotation-attachment">
			{card}
			<button
				type="button"
				className="annotation-detach"
				aria-label={'Detach annotation: ' + quote}
				title="Detach annotation"
				disabled={props.disabled}
				onClick={onDetach}
			>
				<Icon path="M6 6l12 12M18 6 6 18" />
			</button>
		</span>
	)
}
