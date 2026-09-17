import * as React from 'react'
import { useEditor } from 'tldraw'
import { BOOKMARK_SLOTS, BookmarkSlot } from './bookmarks'
import { useCameraBookmarks } from './use-camera-bookmarks'

const MOD_LABEL = navigator.platform.toLowerCase().includes('mac') ? 'Cmd' : 'Ctrl'

function chipTitle(slot: BookmarkSlot, isSet: boolean, isReadonly: boolean) {
	if (isSet) return `Go to camera ${slot} (${slot}) — shift-click to clear`
	if (isReadonly) return `Camera ${slot} is empty`
	return `Save this view to camera ${slot} (${MOD_LABEL}+${slot})`
}

/**
 * A row of camera bookmark chips, rendered above the minimap. Hovering a set chip peeks at that
 * view — the minimap's own viewport rectangle shows where you would land — and leaving restores
 * the previous camera.
 */
export function CameraBookmarkBar() {
	const editor = useEditor()
	const { bookmarks, isReadonly, setSlot, clearSlot, gotoSlot, peekSlot, endPeek } =
		useCameraBookmarks(editor)

	const onClick = (slot: BookmarkSlot, isSet: boolean) => (e: React.MouseEvent) => {
		if (isSet && e.shiftKey) return clearSlot(slot)
		if (isSet) return gotoSlot(slot)
		setSlot(slot)
	}

	return (
		<div className="ptl-camera-bookmarks" onPointerLeave={endPeek}>
			{BOOKMARK_SLOTS.map((slot) => {
				const isSet = !!bookmarks[slot]
				const title = chipTitle(slot, isSet, isReadonly)
				return (
					<button
						key={slot}
						type="button"
						className={`ptl-camera-bookmark ${isSet ? 'is-set' : ''}`}
						title={title}
						aria-label={title}
						disabled={!isSet && isReadonly}
						tabIndex={-1}
						onClick={onClick(slot, isSet)}
						onDoubleClick={(e) => e.stopPropagation()}
						onPointerEnter={() => peekSlot(slot)}
					>
						{slot}
					</button>
				)
			})}
		</div>
	)
}
