import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { AnnotationCard } from './AnnotationControls'
import { AnnotationExample } from './AnnotationExample'

export const title = 'Annotation cards'
const quote = 'Selection action Floating button / immediate editor / context menu'
const comment = 'Refer to the screenshots from the previous message.'
const cases = [
	['Quote only', 'Selection action Floating button / immediate editor / context menu', ''],
	['Short comment', 'Anchored popover', 'Keep this inline.'],
	[
		'Truncated text',
		'Selection action Floating button / immediate editor / context menu',
		'Refer to the screenshots from the previous message.',
	],
	['Hover', 'Anchored popover', comment],
	['Keyboard focus', quote, comment],
	['Selected', quote, comment],
]
export default function AnnotationCardGallery() {
	const [text, setText] = React.useState(quote)
	const [note, setNote] = React.useState(comment)
	return (
		<>
			<GallerySection
				title="Interactive card"
				description="Edit the sample text and click the card to select it. Clear the comment to see the quote alone."
			>
				<div className="annotation-fields">
					<label>
						Quote
						<input value={text} onChange={(e) => setText(e.target.value)} />
					</label>
					<label>
						Comment
						<input value={note} onChange={(e) => setNote(e.target.value)} />
					</label>
				</div>
				<AnnotationExample
					live
					reference={note.trim() ? 'comment' : 'quote'}
					data={{ quote: text, comment: note }}
					render={(props) => <AnnotationCard quote={text} comment={note} {...props} />}
				/>
			</GallerySection>
			{cases.map(([name, quote, comment]) => (
				<GallerySection key={name} title={name}>
					<AnnotationExample
						data={{ quote, comment }}
						reference={
							name === 'Quote only' ? 'quote' : name === 'Truncated text' ? 'comment' : undefined
						}
						hovered={name === 'Hover'}
						focused={name === 'Keyboard focus'}
						selected={name === 'Selected'}
						render={(props) => <AnnotationCard quote={quote} comment={comment} {...props} />}
					/>
				</GallerySection>
			))}
		</>
	)
}
