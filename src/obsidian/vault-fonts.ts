import { App, arrayBufferToBase64, debounce, Plugin } from 'obsidian'
import { LoadedFontFile, parseFontFileName, registerVaultFonts } from 'src/tldraw/custom-fonts'

/**
 * Fonts live in the vault rather than in the plugin: their license doesn't allow publishing them,
 * and this way they sync to every device.
 */
export const VAULT_FONTS_FOLDER = 'tldraw/fonts'

/**
 * Read the fonts in {@linkcode VAULT_FONTS_FOLDER} and add them to tldraw. Uses the adapter
 * because the vault's file index isn't ready while plugins load.
 */
export async function loadVaultFonts(app: App) {
	const { adapter } = app.vault
	try {
		if (!(await adapter.exists(VAULT_FONTS_FOLDER))) return
		const { files } = await adapter.list(VAULT_FONTS_FOLDER)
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
export function watchVaultFonts(plugin: Plugin) {
	const { vault, workspace } = plugin.app
	const reload = debounce(() => void loadVaultFonts(plugin.app), 1000, true)
	const onChange = ({ path }: { path: string }) => {
		if (path.startsWith(`${VAULT_FONTS_FOLDER}/`)) reload()
	}
	// Obsidian reports every existing file as created before the layout is ready.
	workspace.onLayoutReady(() => {
		plugin.registerEvent(vault.on('create', onChange))
		plugin.registerEvent(vault.on('modify', onChange))
		plugin.registerEvent(vault.on('rename', onChange))
	})
}
