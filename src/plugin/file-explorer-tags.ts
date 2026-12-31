import { TFile, View } from 'obsidian'
import type TldrawPlugin from 'src/plugin/TldrawPlugin'

const TAG_TEXT = 'tldraw'
const TAG_CLASS = 'ptl-nav-file-tag'

/** The parts of the file explorer's internals we use. Not in Obsidian's public API. */
type FileExplorerView = View & {
	/** Missing while the view is deferred. Holds every file, including rows scrolled out of view. */
	fileItems?: Record<string, { selfEl?: HTMLElement } | undefined>
}

/**
 * Label markdown drawings in the file explorer, like the "BASE" label Obsidian gives `.base` files.
 *
 * Obsidian only labels files by extension. That covers `.tldr` files, but drawings stored in
 * markdown look like any other note.
 */
export function registerFileExplorerTags(plugin: TldrawPlugin) {
	const { app } = plugin

	const getFileItems = () =>
		app.workspace
			.getLeavesOfType('file-explorer')
			.map((leaf) => (leaf.view as FileExplorerView).fileItems ?? {})

	const updateTag = (selfEl: HTMLElement | undefined, show: boolean) => {
		if (!selfEl) return
		const tag = selfEl.querySelector(`:scope > .${TAG_CLASS}`)
		if (show && !tag) selfEl.createDiv({ cls: ['nav-file-tag', TAG_CLASS], text: TAG_TEXT })
		else if (!show && tag) tag.remove()
	}

	const shouldTag = (file: TFile | null) =>
		file !== null && file.extension === 'md' && plugin.isTldrawFile(file)

	const updateFile = (file: TFile) => {
		const show = shouldTag(file)
		for (const items of getFileItems()) updateTag(items[file.path]?.selfEl, show)
	}

	const updateAll = () => {
		for (const items of getFileItems()) {
			for (const [path, item] of Object.entries(items)) {
				updateTag(item?.selfEl, shouldTag(app.vault.getFileByPath(path)))
			}
		}
	}

	plugin.registerEvent(app.metadataCache.on('changed', updateFile))
	// The metadata cache can still be loading when the layout is ready.
	plugin.registerEvent(app.metadataCache.on('resolved', updateAll))
	// The file explorer can be closed and opened again, which rebuilds its rows.
	plugin.registerEvent(app.workspace.on('layout-change', updateAll))
	app.workspace.onLayoutReady(updateAll)

	// The frontmatter key that marks a drawing is configurable.
	let altKey = plugin.settingsManager.settings.file?.altFrontmatterKey
	plugin.register(
		plugin.settingsManager.store.subscribe(() => {
			const newKey = plugin.settingsManager.settings.file?.altFrontmatterKey
			if (newKey === altKey) return
			altKey = newKey
			updateAll()
		})
	)

	plugin.register(() => {
		for (const items of getFileItems()) {
			for (const item of Object.values(items)) updateTag(item?.selfEl, false)
		}
	})
}
