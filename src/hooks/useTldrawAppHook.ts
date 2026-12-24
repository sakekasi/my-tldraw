import { Platform } from 'obsidian'
import * as React from 'react'
import TldrawPlugin from 'src/main'
import { DEFAULT_ZOOM_SPEED } from 'src/obsidian/TldrawSettingsTab'
import { TldrawPluginMetaData } from 'src/utils/document'
import { Editor, TldrawFile } from 'tldraw'
import { ObsidianTLAssetStore } from 'src/tldraw/asset-store'
import { keepVaultAssetsOnPaste } from 'src/tldraw/monkey-patch/keep-vault-assets'
import useUserPluginSettings from './useUserPluginSettings'

export type SetTldrawFileData = (data: {
	meta: TldrawPluginMetaData
	tldrawFile: TldrawFile
}) => void

export function useTldrawAppEffects({
	editor,
	initialTool,
	isReadonly,
	settingsManager,
	selectNone,
	onEditorMount,
	setFocusedEditor,
}: {
	editor?: Editor
	initialTool?: string
	isReadonly: boolean
	settingsManager: TldrawPlugin['settingsManager']
	selectNone: boolean
	setFocusedEditor: (editor: Editor) => void
	onEditorMount?: (editor: Editor) => void
}) {
	const settings = useUserPluginSettings(settingsManager)

	/**
	 * Effect for editor mounting
	 */
	React.useEffect(() => {
		if (!editor) return

		// monkeyPatchEditorInstance(editor, settingsManager)

		const assetStore = editor.store.props.assets
		if (assetStore instanceof ObsidianTLAssetStore) {
			keepVaultAssetsOnPaste(editor, (blockId) => assetStore.proxy.hasAssetFile(blockId))
		}

		if (selectNone) {
			editor.selectNone()
		}

		const { gridMode, debugMode, snapMode, focusMode, toolSelected, mobileToolSelected } =
			settingsManager.settings

		editor.setCurrentTool(initialTool ?? (Platform.isMobile ? mobileToolSelected : toolSelected))

		editor.user.updateUserPreferences({
			isSnapMode: snapMode,
		})

		editor.updateInstanceState({
			isReadonly: isReadonly,
			isGridMode: gridMode,
			isDebugMode: debugMode,
			isFocusMode: focusMode,
		})

		setFocusedEditor(editor)
		onEditorMount?.(editor)
		// NOTE: These could probably be utilized for storing assets as files in the vault instead of tldraw's default indexedDB.
		// editor.registerExternalAssetHandler
		// editor.registerExternalContentHandler
	}, [editor, settingsManager])

	/**
	 * Effect for user settings change
	 */
	React.useEffect(() => {
		if (!editor) return
		const laserDelayMs = settings.tldrawOptions?.laserDelayMs
		if (laserDelayMs && !Number.isNaN(laserDelayMs)) {
			// @ts-ignore
			// Even this is typed as readonly, we can still modify this property.
			// NOTE: We do not want to re-render the editor, so we do not pass it to the TldrawApp component.
			editor.options.laserDelayMs = laserDelayMs
		}

		editor.setCameraOptions({ zoomSpeed: DEFAULT_ZOOM_SPEED, ...settings.cameraOptions })

		editor.user.updateUserPreferences({
			isPasteAtCursorMode: settings.clipboard?.pasteAtCursor,
		})
	}, [editor, settings])
}
