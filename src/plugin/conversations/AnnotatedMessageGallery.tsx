import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import './annotated-examples.css'
import { AnnotatedMessage } from './AnnotatedMessage'
import { AnnotationPanels } from './AnnotationExample'
import { body, samples } from './annotationSamples'
import { usePassageVisit } from './passageVisit'
export const title = 'Annotated message'
const moved = { ...samples[0], sourceRevision: 0 }
const initial = samples.slice(0, 3)
const cases = [
	['No annotations', [], null],
	['Multiple pins', initial, null],
	['Editing a passage', initial, samples[1]],
	['Overlapping annotations', [samples[0], samples[3]], samples[3]],
	[
		'Same endpoint',
		[samples[0], { ...samples[0], id: 'f', quote: 'retry', range: { start: 15, end: 20 } }],
		null,
	],
] as const
export default function AnnotatedMessageGallery() {
	const { source, visitKey, show } = usePassageVisit<typeof moved>()
	const [annotations, set] = React.useState(initial)
	const [draft, edit] = React.useState<(typeof samples)[number] | null>(null)
	return (
		<>
			<GallerySection
				title="Interactive message"
				description="Select text to add a comment or click a pin to edit one. Enter saves, Escape or clicking outside discards unsaved changes. Try selecting overlapping passages."
			>
				<div className="annotation-demo-actions">
					<Button
						data-annotation-action=""
						disabled={!draft || !annotations.some((a) => a.id === draft.id)}
						onClick={() => {
							set(annotations.filter((a) => a.id !== draft?.id))
							edit(null)
						}}
					>
						Remove selected
					</Button>
					<Button
						onClick={() => {
							set(initial)
							edit(null)
						}}
					>
						Reset
					</Button>
				</div>
				<AnnotationPanels live state={{ body, annotations, draft }}>
					<AnnotatedMessage
						body={body}
						annotations={annotations}
						draft={draft}
						onEdit={edit}
						onSave={(item) => {
							set(
								annotations.some((a) => a.id === item.id)
									? annotations.map((a) => (a.id === item.id ? item : a))
									: [...annotations, item]
							)
							edit(null)
						}}
					/>
				</AnnotationPanels>
			</GallerySection>
			<GallerySection
				title="Revisited passage"
				description="The original text moved after an edit. The saved quote identifies its new position."
			>
				<Button onClick={() => show(moved)}>Revisit quote</Button>
				<AnnotationPanels
					live
					state={{ body: 'Updated. ' + body, revision: 1, highlight: source ?? null }}
				>
					<AnnotatedMessage
						compact
						body={'Updated. ' + body}
						revision={1}
						annotations={[]}
						draft={null}
						highlight={source}
						visitKey={visitKey}
					/>
				</AnnotationPanels>
			</GallerySection>
			{cases.map(([title, annotations, draft], i) => (
				<GallerySection key={title} title={title}>
					<AnnotationPanels
						state={{ body, annotations, draft }}
						reference={i === 1 ? 'message' : undefined}
					>
						<AnnotatedMessage body={body} annotations={annotations} draft={draft} />
					</AnnotationPanels>
				</GallerySection>
			))}
		</>
	)
}
