import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import { AnnotationPanels } from './AnnotationExample'
import { AnnotationStrip } from './AnnotationStrip'

export const title = 'Annotation strip'
const items = [
	{
		id: 'a',
		quote: 'Selection action Floating button / immediate editor / context menu',
		comment: 'Refer to the screenshots from the previous message.',
	},
	{
		id: 'b',
		quote: 'Anchored popover',
		comment: 'I think my decision on selection covers this, too.',
	},
	{ id: 'c', quote: 'Cards above editor', comment: '' },
	{ id: 'd', quote: 'Highlight on hover', comment: 'Match the theme color.' },
	{ id: 'e', quote: 'Overlapping selections', comment: 'Allow both.' },
]
const cases = [
	['Single quote', [items[2]], null],
	['Two comments', items.slice(0, 2), null],
	['Mixed heights', [items[2], items[3]], 'c'],
	['Overflow', items, null],
	['Hidden selection', items, 'e'],
] as const
export default function AnnotationStripGallery() {
	const [annotations, set] = React.useState(items.slice(0, 3))
	const count = annotations.length
	const next = items.find((item) => !annotations.includes(item))
	const [revision, reset] = React.useReducer((n: number) => n + 1, 0)
	const [selected, select] = React.useState<string | null>(null)

	return (
		<>
			<GallerySection
				title="Interactive strip"
				description="Hover a card to detach it with × or open the pill to see every annotation. Add and remove sample cards to check overflow."
			>
				<div className="annotation-demo-actions">
					<Button
						disabled={count === items.length}
						onClick={() => {
							if (next) {
								select(next.id)
								set([...annotations, next])
							}
						}}
					>
						Add card
					</Button>
					<Button
						disabled={!count}
						onClick={() => {
							if (selected === annotations[count - 1].id) select(null)
							set(annotations.slice(0, -1))
						}}
					>
						Remove last
					</Button>
					<Button
						onClick={() => {
							set(items.slice(0, 3))
							reset()
							select(null)
						}}
					>
						Reset
					</Button>
				</div>
				<AnnotationPanels live state={{ annotations, selected }}>
					{count ? (
						<AnnotationStrip
							key={revision}
							annotations={annotations}
							selected={selected}
							onRemove={(id) => {
								select(null)
								set(id === null ? [] : annotations.filter((n) => n.id !== id))
							}}
							onSelect={(id) => select(id === selected ? null : id)}
						/>
					) : (
						<small>No annotations</small>
					)}
				</AnnotationPanels>
			</GallerySection>
			{cases.map(([title, annotations, selected]) => (
				<GallerySection key={title} title={title}>
					<AnnotationPanels
						state={{ annotations, selected }}
						reference={title === 'Two comments' ? 'strip' : undefined}
					>
						<AnnotationStrip annotations={annotations} selected={selected} />
					</AnnotationPanels>
				</GallerySection>
			))}
		</>
	)
}
