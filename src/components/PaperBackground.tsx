import * as React from 'react'
import { useEditor, useQuickReactor } from 'tldraw'
import { MOTTLE_TILE, SPECKS_TILE, paperLayers } from './speckled-paper'

/** Tile size (in page units) of the paper grain texture set in tldraw-theme-overrides.css */
const GRAIN_TILE = 240

/** In the order of the background layers in tldraw-theme-overrides.css: specks, mottle, grain. */
const TILE_SIZES = [SPECKS_TILE, MOTTLE_TILE, GRAIN_TILE]

/**
 * Canvas background whose paper texture pans and zooms with the camera,
 * so the grain feels attached to the drawing rather than the screen.
 */
export default function PaperBackground() {
	const editor = useEditor()
	const ref = React.useRef<HTMLDivElement>(null)

	React.useEffect(() => {
		void paperLayers().then(({ specks, mottle }) => {
			ref.current?.style.setProperty('--ptl-paper-specks', specks)
			ref.current?.style.setProperty('--ptl-paper-mottle', mottle)
		})
	}, [])

	useQuickReactor(
		'paper background camera',
		() => {
			const el = ref.current
			if (!el) return
			const { x, y, z } = editor.getCamera()
			el.style.backgroundSize = TILE_SIZES.map((size) => `${size * z}px ${size * z}px`).join(', ')
			el.style.backgroundPosition = `${x * z}px ${y * z}px`
		},
		[editor]
	)

	return <div ref={ref} className="tl-background" />
}
