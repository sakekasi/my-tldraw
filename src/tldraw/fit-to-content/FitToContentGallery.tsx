import * as React from 'react'
import { useEffect, useState } from 'react'
import { Editor, Tldraw, toRichText } from 'tldraw'
import { GallerySection } from '../../../gallery/registry'
import { useGalleryTheme } from '../../../gallery/use-gallery-theme'
import { TLDRAW_LICENSE_KEY } from '../license'
import { fitToContentShapeUtils } from './fit-to-content'
import 'src/styles/tldraw-theme-overrides.css'

export const title = 'Fit to content'

function FitToContentStory() {
	const theme = useGalleryTheme()
	const [editor, setEditor] = useState<Editor | null>(null)

	useEffect(() => {
		editor?.user.updateUserPreferences({ colorScheme: theme })
	}, [editor, theme])

	return (
		<div
			style={{
				height: 640,
				borderRadius: 12,
				overflow: 'hidden',
				border: '1px solid var(--background-modifier-border)',
			}}
		>
			<Tldraw
				licenseKey={TLDRAW_LICENSE_KEY}
				shapeUtils={fitToContentShapeUtils}
				autoFocus={false}
				onMount={(mounted) => {
					mounted.createShapes([
						{
							type: 'text',
							x: 0,
							y: 0,
							props: { autoSize: false, w: 420, richText: toRichText('Fixed-width text, too wide') },
						},
						{
							type: 'text',
							x: 0,
							y: 120,
							rotation: 0.3,
							props: { autoSize: false, w: 120, richText: toRichText('Wrapped narrow text that should unwrap') },
						},
						{
							type: 'geo',
							x: 0,
							y: 300,
							props: { w: 400, h: 260, richText: toRichText('Oversized box') },
						},
						{
							type: 'geo',
							x: 500,
							y: 300,
							props: { w: 120, h: 80, richText: toRichText('A small box with a long label that wraps a lot') },
						},
						{
							type: 'geo',
							x: 800,
							y: 0,
							props: {
								w: 260,
								h: 140,
								size: 's',
								richText: toRichText('later: "left me with a lot of questions"'),
							},
						},
					])
					mounted.zoomToFit()
					// Handy for poking at the story from the devtools console.
					;(window as unknown as { fitEditor: Editor }).fitEditor = mounted
					setEditor(mounted)
				}}
			/>
		</div>
	)
}

export default function FitToContentGallery() {
	return (
		<GallerySection
			title="Double-click handles"
			description="Select a shape and double-click a handle: sides fit width, top/bottom fit height, corners fit both. The opposite edge stays put."
		>
			<FitToContentStory />
		</GallerySection>
	)
}
