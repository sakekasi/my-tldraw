import { Platform } from 'obsidian'
import * as React from 'react'
import { useEffect, useRef } from 'react'
import { DefaultNavigationPanel, PORTRAIT_BREAKPOINT, useBreakpoint, useEditor } from 'tldraw'
import { CameraBookmarkBar } from 'src/tldraw/camera-bookmarks/CameraBookmarkBar'

/** tldraw's navigation panel (minimap + zoom controls) with the bookmark chips above it. */
export function CameraBookmarkNavigationPanel() {
	const editor = useEditor()
	const ref = useRef<HTMLDivElement>(null)
	// tldraw has no minimap below its tablet breakpoint. On a phone the chips would float there
	// alone, taking canvas space for shortcuts that need a keyboard.
	const hideBookmarks = useBreakpoint() < PORTRAIT_BREAKPOINT.TABLET && Platform.isMobile

	/*
		The panel is absolutely positioned, so it contributes no height to tldraw's bottom layout
		row and reaches up over whatever is anchored above it — the outline panel, most visibly.
		Publish how far it overhangs that row so those panels can keep clear of it.
	*/
	useEffect(() => {
		const element = ref.current
		if (!element) return
		const container = editor.getContainer()
		const bottomRow = container.querySelector('.tlui-layout__bottom')
		if (!bottomRow) return

		const measure = () => {
			const overhang = bottomRow.getBoundingClientRect().top - element.getBoundingClientRect().top
			container.style.setProperty('--ptl-navigation-overhang', `${Math.max(0, overhang)}px`)
		}

		const observer = new ResizeObserver(measure)
		observer.observe(element)
		observer.observe(bottomRow)

		return () => {
			observer.disconnect()
			container.style.removeProperty('--ptl-navigation-overhang')
		}
	}, [editor])

	return (
		<div className="ptl-navigation-panel" ref={ref}>
			{!hideBookmarks && <CameraBookmarkBar />}
			<DefaultNavigationPanel />
		</div>
	)
}
