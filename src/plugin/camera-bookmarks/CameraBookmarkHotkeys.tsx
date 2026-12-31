import * as React from 'react'
import { ComponentType, useEffect } from 'react'
import TldrawPlugin from 'src/plugin/TldrawPlugin'
import { dedupeHotkeys, overrideObsidianHotkeys } from 'src/obsidian/hotkey-overrides'
import { useEditor, useValue } from 'tldraw'
import { BOOKMARK_SLOTS, slotForKey } from 'src/tldraw/camera-bookmarks/bookmarks'
import { useCameraBookmarks } from 'src/tldraw/camera-bookmarks/use-camera-bookmarks'

function isTypingInto(target: EventTarget | null) {
	if (!(target instanceof HTMLElement)) return false
	if (target.isContentEditable) return true
	return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/**
 * StarCraft-style camera bookmarks: Ctrl+1..5 saves the current camera, a bare 1..5 returns to it.
 * Bare digits are unused by tldraw, whose tools are all letter keys. Cmd also saves, but only where
 * it reaches us: Chrome reserves Cmd+1..9 for switching tabs, so the gallery never sees those.
 */
export function CameraBookmarkHotkeys() {
	const editor = useEditor()
	const { setSlot, gotoSlot } = useCameraBookmarks(editor)

	useEffect(() => {
		const container = editor.getContainer()
		// Listen on the document, not the container: tldraw tracks focus itself, and the DOM focus
		// may still be on the body (or on the container's parent) while the editor is "focused".
		const doc = container.ownerDocument

		const onKeyDown = (e: KeyboardEvent) => {
			const slot = slotForKey(e.key)
			if (!slot) return

			if (e.repeat || e.altKey || e.shiftKey) return
			// tldraw's own `isFocused` is only tracked when it manages focus (autoFocus), so go by
			// the DOM: the canvas counts as targeted unless something else holds focus.
			const active = doc.activeElement
			if (active && active !== doc.body && !container.contains(active)) return
			if (editor.getEditingShapeId() !== null) return
			if (isTypingInto(e.target)) return

			e.preventDefault()
			e.stopPropagation()
			if (e.metaKey || e.ctrlKey) return setSlot(slot)
			gotoSlot(slot)
		}

		doc.addEventListener('keydown', onKeyDown, { capture: true })
		return () => doc.removeEventListener('keydown', onKeyDown, { capture: true })
	}, [editor, setSlot, gotoSlot])

	return null
}

/**
 * The hotkeys, plus the Obsidian side: while the canvas is focused, stop Obsidian from handling
 * Mod+1..5 so the events reach us, the same way {@link createHotkeyOverrides} does.
 */
export function createCameraBookmarkHotkeys(plugin: TldrawPlugin): ComponentType {
	return function CameraBookmarkHotkeysWithOverrides() {
		const editor = useEditor()
		const isFocused = useValue('is focused', () => editor.getInstanceState().isFocused, [editor])

		useEffect(() => {
			if (!isFocused) return
			return overrideObsidianHotkeys(
				plugin.app,
				dedupeHotkeys(
					BOOKMARK_SLOTS.flatMap((slot) => [
						{ modifiers: ['Ctrl' as const], key: String(slot) },
						{ modifiers: ['Mod' as const], key: String(slot) },
					])
				)
			)
		}, [isFocused])

		return <CameraBookmarkHotkeys />
	}
}
