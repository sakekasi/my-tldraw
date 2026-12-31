import * as React from 'react'
import './input-layout.css'

type Props = {
	children: React.ReactNode
	leading?: React.ReactNode
	trailing?: React.ReactNode
	layout?: 'inline' | 'stacked'
	className?: string
}

export const InputLayout = React.forwardRef<HTMLDivElement, Props>(function InputLayout(
	{ children, leading, trailing, layout = 'stacked', className = '' },
	ref
) {
	return (
		<div ref={ref} className={('atom-input-layout ' + className).trim()} data-layout={layout}>
			<div className="atom-input-editor">{children}</div>
			{leading != null && <div className="atom-input-leading">{leading}</div>}
			{trailing != null && <div className="atom-input-trailing">{trailing}</div>}
		</div>
	)
})
