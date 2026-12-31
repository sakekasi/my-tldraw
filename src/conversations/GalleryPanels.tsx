import * as React from 'react'
import './gallery.css'

type PanelProps = {
	title?: string
	children: React.ReactNode
	className?: string
	contentRef?: React.Ref<HTMLDivElement>
}

function Panel({ title, children, className, contentRef }: PanelProps) {
	return (
		<div className="gallery-panel">
			<div className="gallery-panel-title">{title}</div>
			<div className={className} ref={contentRef}>
				{children}
			</div>
		</div>
	)
}

export function StatePanel({
	state,
	live = false,
	label = 'State',
}: {
	state: unknown
	live?: boolean
	label?: string
}) {
	return (
		<Panel title={live ? 'Live state · JSON' : 'State · JSON'} className="cc-example-source">
			<pre tabIndex={0} aria-label={label + ' JSON'}>
				{JSON.stringify(state, null, 2)}
			</pre>
		</Panel>
	)
}

export function RenderedPanel({ className = '', title = 'Rendered', ...props }: PanelProps) {
	return <Panel {...props} title={title} className={('cc-example-result ' + className).trim()} />
}
