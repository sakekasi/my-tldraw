import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { AnnotationPin } from './AnnotationControls'
import { AnnotationExample } from './AnnotationExample'

export const title = 'Annotation pins'
export default function AnnotationPinGallery() {
	const [number, setNumber] = React.useState(1)
	return (
		<>
			<GallerySection
				title="Interactive pin"
				description="Change the number, then click the pin or press Space to toggle selection."
			>
				<label className="annotation-control">
					Number{' '}
					<input
						type="range"
						min="1"
						max="99"
						value={number}
						onChange={(e) => setNumber(Number(e.target.value))}
					/>
					{number}
				</label>
				<AnnotationExample
					live
					reference="pin"
					data={{ number }}
					render={(props) => <AnnotationPin number={number} {...props} />}
				/>
			</GallerySection>
			{(['Default', 'Hover', 'Keyboard focus', 'Selected', 'Double digits'] as const).map(
				(name, i) => {
					const number = i === 4 ? 12 : 1
					return (
						<GallerySection key={name} title={name}>
							<AnnotationExample
								data={{ number }}
								reference={i === 0 ? 'pin' : i === 3 ? 'selected-pin' : undefined}
								hovered={i === 1}
								focused={i === 2}
								selected={i === 3}
								render={(props) => <AnnotationPin number={number} {...props} />}
							/>
						</GallerySection>
					)
				}
			)}
		</>
	)
}
