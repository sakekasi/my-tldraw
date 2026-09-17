import { useCallback, useMemo, useRef } from 'react'
import { Editor, useValue } from 'tldraw'
import {
	BookmarkSlot,
	CameraBookmark,
	CameraBookmarks,
	clearBookmark,
	parseBookmarks,
	setBookmark,
} from './bookmarks'

const ANIMATION = { animation: { duration: 160 } } as const
/** A hover peek should feel instant, since it is undone as soon as the pointer leaves. */
const PEEK_ANIMATION = { animation: { duration: 120 } } as const

/** Bookmarks live in the tldraw document meta, so they are saved per file. */
function writeBookmarks(editor: Editor, bookmarks: CameraBookmarks) {
	const meta = editor.getDocumentSettings().meta
	editor.run(() => editor.updateDocumentSettings({ meta: { ...meta, cameraBookmarks: bookmarks } }), {
		history: 'ignore',
	})
}

export function useCameraBookmarks(editor: Editor) {
	const stored = useValue(
		'camera bookmarks',
		() => JSON.stringify(editor.getDocumentSettings().meta.cameraBookmarks ?? {}),
		[editor]
	)
	const bookmarks = useMemo(() => parseBookmarks(JSON.parse(stored)), [stored])

	const isReadonly = useValue('is readonly', () => editor.getIsReadonly(), [editor])

	/** Where the camera was before the current hover peek started. */
	const peekedFrom = useRef<CameraBookmark | undefined>(undefined)

	const setSlot = useCallback(
		(slot: BookmarkSlot) => {
			if (isReadonly) return
			// Never save the peeked camera: what the user means is where they actually are.
			const camera = peekedFrom.current ?? editor.getCamera()
			writeBookmarks(editor, setBookmark(bookmarks, slot, camera))
		},
		[editor, bookmarks, isReadonly]
	)

	const clearSlot = useCallback(
		(slot: BookmarkSlot) => {
			if (isReadonly) return
			writeBookmarks(editor, clearBookmark(bookmarks, slot))
		},
		[editor, bookmarks, isReadonly]
	)

	const gotoSlot = useCallback(
		(slot: BookmarkSlot) => {
			const bookmark = bookmarks[slot]
			if (!bookmark) return
			// A click ends any peek, so the jump sticks once the pointer leaves.
			peekedFrom.current = undefined
			editor.setCamera(bookmark, ANIMATION)
		},
		[editor, bookmarks]
	)

	const peekSlot = useCallback(
		(slot: BookmarkSlot) => {
			const bookmark = bookmarks[slot]
			if (!bookmark) return
			peekedFrom.current ??= editor.getCamera()
			editor.setCamera(bookmark, PEEK_ANIMATION)
		},
		[editor, bookmarks]
	)

	const endPeek = useCallback(() => {
		const from = peekedFrom.current
		if (!from) return
		peekedFrom.current = undefined
		editor.setCamera(from, PEEK_ANIMATION)
	}, [editor])

	return { bookmarks, isReadonly, setSlot, clearSlot, gotoSlot, peekSlot, endPeek }
}
