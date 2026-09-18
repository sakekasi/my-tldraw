import * as React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { createShapeId, Editor, TLComponents, TLUiOverrides, Tldraw } from 'tldraw'
import { GallerySection } from '../../../gallery/registry'
import { useGalleryTheme } from '../../../gallery/use-gallery-theme'
import { tidyUpIcon } from '../../assets/data-icons'
import { TLDRAW_LICENSE_KEY } from '../license'
import { PLUGIN_ACTION_TIDY_UP, tidyUpShapes } from './arrange'
import { PluginStylePanel } from '../style-panel/PluginStylePanel'
import 'src/styles/arrange.css'
import 'src/styles/tldraw-theme-overrides.css'

export const title = 'Arrange'

const components: TLComponents = { StylePanel: PluginStylePanel }

const assetUrls = { icons: { [PLUGIN_ACTION_TIDY_UP]: tidyUpIcon } }

/**
 * The same actions `uiOverrides` registers in the plugin, minus the plugin dependency so
 * the stories can run standalone.
 */
const overrides: TLUiOverrides = {
	actions: (editor, actions) => ({
		...actions,
		[PLUGIN_ACTION_TIDY_UP]: {
			id: PLUGIN_ACTION_TIDY_UP,
			label: { default: 'Tidy up' },
			icon: PLUGIN_ACTION_TIDY_UP,
			kbd: 'alt+shift+t',
			onSelect: () => tidyUpShapes(editor),
		},
	}),
}

interface Fixture {
	x: number
	y: number
	w?: number
	h?: number
}

/** A scattered 3x2 grid: the case tidy up exists for. */
const SCATTERED: Fixture[] = [
	{ x: 0, y: 0 },
	{ x: 230, y: 18 },
	{ x: 455, y: -14 },
	{ x: 24, y: 260 },
	{ x: 218, y: 285 },
	{ x: 470, y: 268 },
]

/** A loose row with uneven gaps and mixed widths. */
const ROW: Fixture[] = [
	{ x: 0, y: 0 },
	{ x: 260, y: 22 },
	{ x: 380, y: -8, w: 260 },
	{ x: 760, y: 12 },
]

/** A loose column, to check the single-column path. */
const COLUMN: Fixture[] = [
	{ x: 0, y: 0 },
	{ x: 46, y: 220 },
	{ x: 18, y: 530 },
	{ x: 60, y: 700 },
]

/** Wildly different sizes: columns should size to the widest shape in each. */
const MIXED: Fixture[] = [
	{ x: 0, y: 0, w: 300, h: 180 },
	{ x: 340, y: 40, w: 120, h: 90 },
	{ x: 10, y: 250, w: 140, h: 200 },
	{ x: 300, y: 300, w: 260, h: 120 },
]

/** An already-even 3x2 grid: both spacing fields show a number. */
const EVEN_GRID: Fixture[] = [
	{ x: 0, y: 0 },
	{ x: 220, y: 0 },
	{ x: 440, y: 0 },
	{ x: 0, y: 200 },
	{ x: 220, y: 200 },
	{ x: 440, y: 200 },
]

function ArrangeStory({ fixtures }: { fixtures: Fixture[] }) {
	const theme = useGalleryTheme()
	const [editor, setEditor] = useState<Editor | null>(null)

	useEffect(() => {
		editor?.user.updateUserPreferences({ colorScheme: theme })
	}, [editor, theme])

	const colors = useMemo(
		() => ['blue', 'red', 'green', 'violet', 'orange', 'light-blue'] as const,
		[]
	)

	return (
		<div
			style={{
				height: 720,
				borderRadius: 12,
				overflow: 'hidden',
				border: '1px solid var(--background-modifier-border)',
			}}
		>
			<Tldraw
				licenseKey={TLDRAW_LICENSE_KEY}
				components={components}
				overrides={overrides}
				assetUrls={assetUrls}
				autoFocus={false}
				onMount={(mounted) => {
					const ids = fixtures.map(() => createShapeId())
					mounted.run(
						() => {
							mounted.createShapes(
								fixtures.map((fixture, i) => ({
									id: ids[i],
									type: 'geo' as const,
									x: fixture.x,
									y: fixture.y,
									props: {
										w: fixture.w ?? 180,
										h: fixture.h ?? 140,
										color: colors[i % colors.length],
										fill: 'semi' as const,
									},
								}))
							)
						},
						{ history: 'ignore' }
					)
					mounted.zoomToFit({ animation: { duration: 0 } })
					// Start with everything selected, so the Alignment row is visible on load.
					mounted.setSelectedShapes(ids)
					setEditor(mounted)
					const win = window as unknown as { arrangeEditor?: Editor }
					win.arrangeEditor = mounted
				}}
			/>
		</div>
	)
}

export default function ArrangeGallery() {
	return (
		<>
			<GallerySection
				title="Scattered grid"
				description="The Align and Arrange sections appear at the bottom of the style panel whenever two or more shapes are selected. Tidy up snaps these into an even 3x2 grid, keeping their left-to-right, top-to-bottom order."
			>
				<ArrangeStory fixtures={SCATTERED} />
			</GallerySection>
			<GallerySection
				title="Loose row"
				description="Uneven gaps and one wide shape. Tidy up evens the gaps out to the tightest one already there, while Distribute horizontal leaves the outermost two where they are and evens out everything between."
			>
				<ArrangeStory fixtures={ROW} />
			</GallerySection>
			<GallerySection
				title="Loose column"
				description="A single column: tidy up left-aligns it and evens the vertical gaps. Select just one shape to see the Align and Arrange sections disappear."
			>
				<ArrangeStory fixtures={COLUMN} />
			</GallerySection>
			<GallerySection
				title="Mixed sizes"
				description="Columns take the width of their widest shape and shorter shapes centre in their row band, so a grid of uneven cards still reads as a grid."
			>
				<ArrangeStory fixtures={MIXED} />
			</GallerySection>
			<GallerySection
				title="Even grid"
				description="Evenly spaced shapes show their gaps in the Spacing section: 40 across, 60 down. Type a new value (or use the arrow keys) to respace them. The scattered stories above show Mixed until you tidy them up."
			>
				<ArrangeStory fixtures={EVEN_GRID} />
			</GallerySection>
		</>
	)
}
