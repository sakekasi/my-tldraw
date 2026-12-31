import * as React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { createShapeId, Editor, TLComponents, Tldraw } from 'tldraw'
import { GallerySection } from '../../../gallery/registry'
import { useGalleryTheme } from '../../../gallery/use-gallery-theme'
import { TLDRAW_LICENSE_KEY } from 'src/tldraw/license'
import { CameraBookmarks } from 'src/tldraw/camera-bookmarks/bookmarks'
import { CameraBookmarkHotkeys } from './CameraBookmarkHotkeys'
import { CameraBookmarkNavigationPanel } from 'src/plugin/camera-bookmarks/CameraBookmarkNavigationPanel'
import 'src/styles/camera-bookmarks.css'
import 'src/styles/tldraw-theme-overrides.css'

export const title = 'Camera Bookmarks'

const COLORS = ['blue', 'red', 'green', 'violet', 'orange'] as const

/** Five boards spread far apart, so jumping between bookmarks is obvious. */
function seedBoards(editor: Editor) {
	COLORS.forEach((color, i) => {
		const frameId = createShapeId()
		editor.createShape({
			id: frameId,
			type: 'frame',
			x: i * 2400,
			y: (i % 2) * 1600,
			props: { w: 800, h: 600, name: `Board ${i + 1}` },
		})
		editor.createShapes(
			Array.from({ length: 6 }, (_, n) => ({
				type: 'geo' as const,
				parentId: frameId,
				x: 40 + (n % 3) * 250,
				y: 40 + Math.floor(n / 3) * 280,
				props: { w: 200, h: 240, color, fill: 'semi' as const },
			}))
		)
	})
}

function BookmarkStory({ preset }: { preset: CameraBookmarks }) {
	const theme = useGalleryTheme()
	const [editor, setEditor] = useState<Editor | null>(null)

	const components = useMemo<TLComponents>(
		() => ({
			NavigationPanel: CameraBookmarkNavigationPanel,
			InFrontOfTheCanvas: CameraBookmarkHotkeys,
		}),
		[]
	)

	useEffect(() => {
		editor?.user.updateUserPreferences({ colorScheme: theme })
	}, [editor, theme])

	return (
		<div
			style={{
				height: 560,
				borderRadius: 12,
				overflow: 'hidden',
				border: '1px solid var(--background-modifier-border)',
			}}
		>
			<Tldraw
				licenseKey={TLDRAW_LICENSE_KEY}
				components={components}
				autoFocus={false}
				onMount={(mounted) => {
					mounted.run(
						() => {
							seedBoards(mounted)
							mounted.updateDocumentSettings({ meta: { cameraBookmarks: preset } })
						},
						{ history: 'ignore' }
					)
					mounted.zoomToFit({ animation: { duration: 0 } })
					mounted.selectNone()
					setEditor(mounted)
					// Debug handle for poking at stories from devtools.
					const win = window as unknown as { bookmarkEditor?: Editor }
					win.bookmarkEditor = mounted
				}}
			/>
		</div>
	)
}

export default function CameraBookmarksGallery() {
	return (
		<>
			<GallerySection
				title="Some slots set"
				description="Slots 1 and 3 point at far apart boards, the rest are empty. Try: hover a filled chip to peek (the minimap viewport moves; leaving restores your view), click to jump, shift-click to clear, click an empty chip to save the current view. Keyboard: click the canvas first, then Ctrl+1..5 to save and 1..5 to return."
			>
				<BookmarkStory
					preset={{ 1: { x: 0, y: 0, z: 1 }, 3: { x: -4800, y: -1600, z: 0.5 } }}
				/>
			</GallerySection>
			<GallerySection
				title="Empty"
				description="Nothing saved yet: every chip is dashed and clicking one saves the current camera."
			>
				<BookmarkStory preset={{}} />
			</GallerySection>
		</>
	)
}
