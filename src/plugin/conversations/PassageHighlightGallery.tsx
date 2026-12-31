import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import { AnnotationPanels } from './AnnotationExample'
import { MarkdownBody } from './MarkdownMessage'
import { PassageHighlight } from './PassageHighlight'

export const title = 'Passage highlights'
const body = 'Keep the **first retry** at `30s` and double the delay after each failure.'
const ranges = [
	{ start: 9, end: 27 },
	{ start: 24, end: 48 },
]
const cases = [
	{ title: 'Single line', text: 'Selection action', ranges: [{ start: 0, end: 16 }] },
	{
		title: 'Multiple lines',
		text: 'Keep the first retry at 30 seconds.\nDouble the delay after each failure.\nStop after five attempts.',
		ranges: [{ start: 9, end: 80 }],
	},
	{ title: 'Across Markdown', text: body, ranges: ranges.slice(0, 1) },
	{ title: 'Overlapping passages', text: body, ranges },
	{ title: 'Annotated message', text: body, ranges: [ranges[0], { start: 32, end: 48 }] },
]
export default function PassageHighlightGallery() {
	const [active, setActive] = React.useState<number | null>(0)
	const [selection, select] = React.useState<{ start: number; end: number } | null>(null)
	const shown = selection ? [selection] : ranges
	function choose(i: number | null) {
		select(null)
		setActive(i)
	}
	return (
		<>
			<GallerySection
				title="Interactive passage"
				description="Select text to try a new highlight, or switch between the two overlapping passages. Offsets count rendered text."
			>
				<div className="annotation-demo-actions">
					{ranges.map((_, i) => (
						<Button key={i} aria-pressed={!selection && active === i} onClick={() => choose(i)}>
							Passage {i + 1}
						</Button>
					))}
					<Button onClick={() => choose(null)}>Clear</Button>
				</div>
				<AnnotationPanels live state={{ body, ranges: shown, active }}>
					<PassageHighlight
						ranges={shown}
						active={active}
						onSelectRange={(range) => {
							select(range)
							setActive(0)
						}}
					>
						<MarkdownBody body={body} />
					</PassageHighlight>
				</AnnotationPanels>
			</GallerySection>
			{cases.map(({ title, text, ranges }, i) => (
				<GallerySection key={title} title={title}>
					<AnnotationPanels
						state={{ text, ranges, active: 0, pins: i === 4 }}
						reference={i === 0 ? 'highlight' : undefined}
					>
						<PassageHighlight ranges={ranges} active={0} pins={i === 4}>
							{i < 2 ? <span>{text}</span> : <MarkdownBody body={text} />}
						</PassageHighlight>
					</AnnotationPanels>
				</GallerySection>
			))}
		</>
	)
}
