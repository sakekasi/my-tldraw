import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import { AnnotationEditor } from './AnnotationEditor'
import { AnnotationPanels } from './AnnotationExample'

export const title = 'Annotation editor'
const examples = [
	['Empty comment', ''],
	['Plain comment', 'Keep this inline.'],
	['Formatted comment', 'Try **two** retries at `30s`.'],
	['Multiline comment', 'Check the timeout.\nThen retry the request.'],
	['Wrapped comment', 'Could we keep the previous result while the next request is running?'],
]
export default function AnnotationEditorGallery() {
	const [value, edit] = React.useState('')
	const [saved, save] = React.useState<string | null>(null)
	return (
		<>
			<GallerySection
				title="Interactive editor"
				description="Enter confirms the annotation, even without a comment. Shift+Enter adds a line. Escape restores the last confirmed text."
			>
				<AnnotationPanels live state={{ value, confirmed: saved }} reference="editor">
					<AnnotationEditor
						value={value}
						onChange={edit}
						onConfirm={save}
						onCancel={() => edit(saved ?? '')}
					/>
				</AnnotationPanels>
				<div className="annotation-demo-actions">
					<Button
						onClick={() => {
							save(null)
							edit('')
						}}
					>
						Reset
					</Button>
					<span role="status">
						{saved !== null &&
							(saved.trim() ? 'Comment saved in this example' : 'Quote saved without a comment')}
					</span>
				</div>
			</GallerySection>
			{examples.map(([title, value]) => (
				<GallerySection key={title} title={title}>
					<AnnotationPanels state={{ value }} reference={!value ? 'editor' : undefined}>
						<AnnotationEditor value={value} />
					</AnnotationPanels>
				</GallerySection>
			))}
		</>
	)
}
