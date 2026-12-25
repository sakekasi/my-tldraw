import { arrayBufferToBase64, debounce, normalizePath } from 'obsidian'
import TldrawPlugin from 'src/plugin/TldrawPlugin'
import { LoadedFontFile, parseFontFileName, registerVaultFonts } from 'src/tldraw/custom-fonts'

/**
 * Fonts live with the other tldraw assets in the vault, `tldraw/assets/fonts` by default, rather
 * than in the plugin: their license doesn't allow publishing them, and this way they sync to every
 * device.
 */
function getFontsFolder(plugin: TldrawPlugin) {
	return normalizePath(`${plugin.settingsManager.settings.fileDestinations.assetsFolder}/fonts`)
}

/**
 * Read the fonts in the vault's tldraw assets folder and add them to tldraw. Uses the adapter
 * because the vault's file index isn't ready while plugins load.
 */
export async function loadVaultFonts(plugin: TldrawPlugin) {
	const { adapter } = plugin.app.vault
	const folder = getFontsFolder(plugin)
	try {
		if (!(await adapter.exists(folder))) return
		const { files } = await adapter.list(folder)
		const loaded = await Promise.all(
			files.map(async (path): Promise<LoadedFontFile[]> => {
				const font = parseFontFileName(path.slice(path.lastIndexOf('/') + 1))
				if (!font) return []
				try {
					// Data URLs also embed in exports and embed previews.
					const data = arrayBufferToBase64(await adapter.readBinary(path))
					return [{ ...font, url: `data:font/woff2;base64,${data}` }]
				} catch (e) {
					console.error(`Could not read the font ${path}`, e)
					return []
				}
			})
		)
		registerVaultFonts(loaded.flat())
	} catch (e) {
		// Drawings still open without the fonts.
		console.error('Could not load the fonts in the vault', e)
	}
}

/** Pick up fonts that sync in or are added later. Drawings use them the next time they open. */
export function watchVaultFonts(plugin: TldrawPlugin) {
	const { vault, workspace } = plugin.app
	const reload = debounce(() => void loadVaultFonts(plugin), 1000, true)
	const onChange = ({ path }: { path: string }) => {
		if (path.startsWith(`${getFontsFolder(plugin)}/`)) reload()
	}
	// Obsidian reports every existing file as created before the layout is ready.
	workspace.onLayoutReady(() => {
		plugin.registerEvent(vault.on('create', onChange))
		plugin.registerEvent(vault.on('modify', onChange))
		plugin.registerEvent(vault.on('rename', onChange))
	})
}
