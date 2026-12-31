import * as React from 'react'
import { AnnotationStrip } from './AnnotationStrip'
import { MarkdownComposer } from './MarkdownComposer'

type Props = React.ComponentProps<typeof AnnotationStrip> &
	Omit<React.ComponentProps<typeof MarkdownComposer>, 'header' | 'allowEmpty'>
export function AnnotatedComposer({ annotations, selected, onSelect, onRemove, ...editor }: Props) {
	const hasCards = annotations.length > 0
	return (
		<div className="annotated-composer">
			<MarkdownComposer
				{...editor}
				allowEmpty={hasCards}
				header={
					hasCards ? (
						<AnnotationStrip
							annotations={annotations}
							selected={selected}
							onSelect={onSelect}
							onRemove={onRemove}
						/>
					) : null
				}
			/>
		</div>
	)
}
