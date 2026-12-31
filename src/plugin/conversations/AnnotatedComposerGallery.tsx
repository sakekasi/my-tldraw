import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import './annotated-examples.css'
import { AnnotatedComposer } from './AnnotatedComposer'
import { AnnotationPanels } from './AnnotationExample'
import { samples } from './annotationSamples'
export const title = 'Annotated composer'
const cases = [
	['No annotations', [], 'Keep the current timeout.'],
	[
		'Annotations only',
		[
			{
				id: 'a',
				quote: 'Selection action Floating button / immediate editor / context menu',
				comment: '',
			},
		],
		'',
	],
	['Comment and Markdown', samples.slice(0, 2), 'Try **two** retries at `30s`.'],
	['Selected card', samples.slice(1, 3), ''],
	['Overflow', samples, 'First check the delay.\nThen check the queue.'],
] as const
const initial = samples.slice(0, 2)
export default function AnnotatedComposerGallery() {
	const [annotations, set] = React.useState(initial)
	const [selected, select] = React.useState<string | null>(null)
	const [value, edit] = React.useState('')
	const [sent, save] = React.useState<{ body: string; annotations: typeof initial } | null>(null)
	const next = samples.find((a) => !annotations.includes(a))
	function reset() {
		set(initial)
		edit('')
		select(null)
		save(null)
	}
	return (
		<>
			<GallerySection
				title="Interactive composer"
				description="Hover a card and click × to detach it or add another excerpt. Send tests the draft locally, including annotations without a message."
			>
				<div className="annotation-demo-actions">
					<Button
						disabled={!next}
						onClick={() => {
							if (next) {
								set([...annotations, next])
								select(next.id)
							}
						}}
					>
						Add excerpt
					</Button>
					<Button
						disabled={!selected}
						onClick={() => {
							set(annotations.filter((a) => a.id !== selected))
							select(null)
						}}
					>
						Remove selected
					</Button>
					<Button onClick={reset}>Reset</Button>
					<span role="status">{sent && 'Sent in this example'}</span>
				</div>
				<AnnotationPanels live state={{ body: value, annotations, selected, sent }}>
					<AnnotatedComposer
						value={value}
						annotations={annotations}
						selected={selected}
						onRemove={(id) => {
							select(null)
							set(id === null ? [] : annotations.filter((n) => n.id !== id))
						}}
						onSelect={(id) => select(id === selected ? null : id)}
						onChange={edit}
						onSend={(body) => {
							save({ body, annotations })
							set([])
							edit('')
							select(null)
						}}
					/>
				</AnnotationPanels>
			</GallerySection>
			{cases.map(([title, annotations, value], i) => {
				const selected = i === 3 ? 'b' : null
				return (
					<GallerySection key={title} title={title}>
						<AnnotationPanels
							state={{ body: value, annotations, selected }}
							reference={i === 1 ? 'composer' : undefined}
						>
							<AnnotatedComposer annotations={annotations} value={value} selected={selected} />
						</AnnotationPanels>
					</GallerySection>
				)
			})}
		</>
	)
}
