import * as React from 'react'
import { DefaultNavigationPanel } from 'tldraw'
import { CameraBookmarkBar } from './CameraBookmarkBar'

/** tldraw's navigation panel (minimap + zoom controls) with the bookmark chips above it. */
export function CameraBookmarkNavigationPanel() {
	return (
		<div className="ptl-navigation-panel">
			<CameraBookmarkBar />
			<DefaultNavigationPanel />
		</div>
	)
}
