/**
 * StarCraft-style camera bookmarks. Slots live in the tldraw document meta, so they are saved
 * per drawing, the same way the outline panel state is.
 */

export type CameraBookmark = {
	x: number
	y: number
	z: number
}

export type BookmarkSlot = 1 | 2 | 3 | 4 | 5

export const BOOKMARK_SLOTS: readonly BookmarkSlot[] = [1, 2, 3, 4, 5]

/** Persisted shape: a sparse map of slot number to camera. */
export type CameraBookmarks = Partial<Record<BookmarkSlot, CameraBookmark>>

function isSlot(value: unknown): value is BookmarkSlot {
	return BOOKMARK_SLOTS.includes(Number(value) as BookmarkSlot)
}

function isBookmark(value: unknown): value is CameraBookmark {
	if (typeof value !== 'object' || value === null) return false
	const { x, y, z } = value as Record<string, unknown>
	return [x, y, z].every((n) => typeof n === 'number' && Number.isFinite(n))
}

/** Anything may be sitting in the document meta, so drop entries that don't look like bookmarks. */
export function parseBookmarks(stored: unknown): CameraBookmarks {
	if (typeof stored !== 'object' || stored === null) return {}
	return Object.entries(stored as Record<string, unknown>)
		.filter(([slot, value]) => isSlot(slot) && isBookmark(value))
		.reduce<CameraBookmarks>((acc, [slot, value]) => ({ ...acc, [Number(slot)]: value }), {})
}

export function setBookmark(
	bookmarks: CameraBookmarks,
	slot: BookmarkSlot,
	camera: CameraBookmark
): CameraBookmarks {
	return { ...bookmarks, [slot]: { x: camera.x, y: camera.y, z: camera.z } }
}

export function clearBookmark(bookmarks: CameraBookmarks, slot: BookmarkSlot): CameraBookmarks {
	const { [slot]: _removed, ...rest } = bookmarks
	return rest
}

/** The digit keys `1`-`5`, as they arrive on a KeyboardEvent. */
export function slotForKey(key: string): BookmarkSlot | undefined {
	return isSlot(key) ? (Number(key) as BookmarkSlot) : undefined
}
