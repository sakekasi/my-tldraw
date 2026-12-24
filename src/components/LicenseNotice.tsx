import React from 'react'
import { Editor, useValue } from 'tldraw'

/** The states in which tldraw's `LicenseProvider` removes the editor after five seconds. */
const BLOCKED_STATES = ['expired', 'unlicensed-production']

/**
 * tldraw removes the whole editor when its license key doesn't cover the page's address, and leaves
 * an empty box behind. Obsidian's address is `app://obsidian.md` on desktop but
 * `capacitor://localhost` on iOS, so a key can work on one and not the other. This sits behind the
 * editor and says why the drawing went away.
 */
export function LicenseNotice({ editor }: { editor: Editor }) {
	const isBlocked = useValue(
		'license blocked',
		() => {
			// tldraw marks `licenseManager` as internal, so it's missing from the published types.
			const { licenseManager } = editor as Editor & {
				licenseManager?: { state: { get(): string } }
			}
			return BLOCKED_STATES.includes(licenseManager?.state.get() ?? '')
		},
		[editor]
	)
	if (!isBlocked) return null

	return (
		<div className="ptl-offline-unsupported ptl-license-notice">
			<h3>tldraw can&apos;t open on this device</h3>
			<p>
				The plugin&apos;s tldraw license key doesn&apos;t cover Obsidian here (
				{window.location.origin}
				), so tldraw closed the editor. Your drawing is still saved in the vault.
			</p>
		</div>
	)
}
