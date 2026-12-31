import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import { AnchoredAnnotationEditor } from './AnchoredAnnotationEditor'
import { AnnotationPanels } from './AnnotationExample'
import { MarkdownBody } from './MarkdownMessage'

export const title = 'Anchored annotation editor'
const text =
	'Keep the first retry at 30 seconds. Double the delay after each failure. Stop after five attempts.'
const examples = [
	['Above selection', 'Selection action', 'Selection action', '', 78],
	['Near top edge', text, 'first retry', '', 4],
	['Near right edge', 'Compare both options before saving.', 'saving', 'Check this.', 76],
	['Wrapped selection', text, '30 seconds. Double the delay after each failure.', '', 80],
	['Multiline comment', text, 'first retry', 'Try **two** retries.\nThen stop.', 105],
] as const
const body =
	'Keep the **first retry** at `30 seconds`. Double the delay after each failure. Stop after five attempts.'
const initial = { start: 9, end: 20 }
export default function AnchoredAnnotationEditorGallery() {
	const [range, setRange] = React.useState(initial)
	const [comment, edit] = React.useState('')
	const [saved, save] = React.useState<{ range: typeof initial; comment: string } | null>(null)
	const [open, show] = React.useState(true)
	return (
		<>
			<GallerySection
				title="Interactive selection"
				description="Select text to open the editor. Enter confirms the example, Escape cancels. Click the numbered pin to edit it again."
			>
				<div className="annotation-demo-actions">
					<Button
						onClick={() => {
							save(null)
							setRange(initial)
							edit('')
							show(true)
						}}
					>
						Reset
					</Button>
					<span role="status">
						{open ? 'Editing a passage' : saved ? 'Saved in this example' : 'Select a passage'}
					</span>
				</div>
				<AnnotationPanels
					live
					state={{ body, range: open ? range : saved?.range, comment, open, saved }}
				>
					<AnchoredAnnotationEditor
						range={open ? range : saved?.range}
						open={open}
						value={comment}
						onChange={edit}
						onSelectRange={(r) => {
							setRange(r)
							edit('')
							show(true)
						}}
						onConfirm={(value) => {
							save({ range, comment: value })
							show(false)
						}}
						onCancel={() => {
							edit(saved?.comment ?? '')
							show(false)
						}}
						onReopen={() => {
							if (saved) {
								setRange(saved.range)
								edit(saved.comment)
								show(true)
							}
						}}
					>
						<MarkdownBody body={body} />
					</AnchoredAnnotationEditor>
				</AnnotationPanels>
			</GallerySection>
			{examples.map(([title, text, quote, value, top], i) => {
				const start = text.indexOf(quote)
				const range = { start, end: start + quote.length }
				return (
					<GallerySection key={title} title={title}>
						<AnnotationPanels
							state={{ text, range, value, top }}
							reference={i === 0 ? 'anchor' : undefined}
						>
							<AnchoredAnnotationEditor open range={range} value={value} top={top}>
								<span>{text}</span>
							</AnchoredAnnotationEditor>
						</AnnotationPanels>
					</GallerySection>
				)
			})}
		</>
	)
}
