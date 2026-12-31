import * as React from 'react'
import type { AnnotationControlProps } from './AnnotationControls'
import { RenderedPanel, StatePanel } from './GalleryPanels'
import './annotation-examples.css'

const references = import.meta.glob<string>('./references/annotations/*.png', {
	eager: true,
	import: 'default',
	query: '?url&no-inline',
})

const widths = {
	pin: 40,
	'selected-pin': 40,
	quote: 240,
	comment: 240,
	editor: 310,
	highlight: 110,
	strip: 468,
	anchor: 317,
	composer: 750,
	message: 328,
}
type Reference = keyof typeof widths
export function AnnotationExample({
	data,
	reference,
	live = false,
	hovered = false,
	focused = false,
	selected = false,
	render,
}: {
	data: Record<string, string | number>
	reference?: Reference
	live?: boolean
	hovered?: boolean
	focused?: boolean
	selected?: boolean
	render: (props: AnnotationControlProps) => React.ReactNode
}) {
	const [state, set] = React.useState({ hovered, focused, selected })
	const events: AnnotationControlProps = live
		? {
				selected: state.selected,
				onMouseEnter: () => set((s) => ({ ...s, hovered: true })),
				onMouseLeave: () => set((s) => ({ ...s, hovered: false })),
				onFocus: (e) => {
					const focused = e.currentTarget.matches(':focus-visible')
					set((s) => ({ ...s, focused }))
				},
				onBlur: () => set((s) => ({ ...s, focused: false })),
				onClick: () => set((s) => ({ ...s, selected: !s.selected })),
			}
		: { selected, disabled: true }
	return (
		<AnnotationPanels live={live} state={{ ...data, ...state }} reference={reference}>
			<div data-hovered={state.hovered} data-focused={state.focused}>
				{render(events)}
			</div>
		</AnnotationPanels>
	)
}
export function AnnotationPanels({
	state,
	reference,
	live = false,
	children,
}: {
	state: unknown
	reference?: Reference
	live?: boolean
	children: React.ReactNode
}) {
	const src = reference && references[`./references/annotations/${reference}.png`]
	return (
		<div className="cc-example annotation-example">
			<div className="cc-example-pair">
				<StatePanel live={live} state={state} />
				<RenderedPanel>{children}</RenderedPanel>
				{src && (
					<RenderedPanel title="Codex reference" className="annotation-reference">
						<a href={src} target="_blank" rel="noreferrer">
							<img
								width={reference && widths[reference]}
								src={src}
								alt={'Codex annotation ' + reference}
							/>
						</a>
					</RenderedPanel>
				)}
			</div>
		</div>
	)
}
