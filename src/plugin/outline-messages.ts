import { TFile } from 'obsidian'
import { Notifier } from 'src/lib/notifier'
import TldrawPlugin from 'src/plugin/TldrawPlugin'
import { navigateToBlockCache } from 'src/plugin/file/navigate'
import { BlockRefAssetId } from 'src/plugin/assets/asset-store'
import { OutlineMessage, OutlineMessagesSource } from 'src/tldraw/outline/MessagesSection'
import { DocumentMessage } from './stores/TLDataDocumentMessages'
import { MainDataMessages } from './stores/TLDataDocumentStoreManager'

type BlockRefAsset = NonNullable<Extract<DocumentMessage, { type: 'blockRefError' }>['state']['asset']>

function assetDetail(asset: BlockRefAsset) {
	switch (asset.message) {
		case 'notFound':
			return 'Asset block reference was not found.'
		case 'notALink':
			return 'Block does not reference a link.'
		case 'unknownFile':
			return `Block links to unknown file: "${asset.link}".`
		case 'errorLoading':
			return `Error loading asset from "${asset.link}" in block.`
	}
}

function toOutlineMessage(
	plugin: TldrawPlugin,
	tFile: TFile,
	message: DocumentMessage,
	index: number
): OutlineMessage {
	const { blockId, asset } = message.state
	const item = asset?.item
	return {
		key: blockId ?? `message-${index}`,
		title: blockId ? `^${blockId}` : 'Block reference',
		detail: asset ? assetDetail(asset) : 'Unknown block reference error.',
		assetSrc: blockId ? (`obsidian.blockref.${blockId}` satisfies BlockRefAssetId) : undefined,
		onGoTo: item ? () => void navigateToBlockCache(plugin, tFile, item) : undefined,
		onDismiss: () => message.dismiss(),
	}
}

/**
 * Adapts a document's messages for the outline panel, plus a reveal signal for the view-header
 * messages button.
 */
export function createOutlineMessagesSource(
	plugin: TldrawPlugin,
	messages: MainDataMessages
): OutlineMessagesSource & { reveal(): void } {
	const revealNotifier = new Notifier()
	// useSyncExternalStore needs a stable snapshot between changes.
	let cache: OutlineMessage[] | undefined

	return {
		getAll: () => {
			if (cache) return cache
			const tFile = messages.getFile()
			cache = messages.getAll().map((m, i) => toOutlineMessage(plugin, tFile, m, i))
			return cache
		},
		subscribe: (listener) =>
			messages.addListener(() => {
				cache = undefined
				listener()
			}),
		dismissAll: () => messages.dismissAll(),
		onRevealRequest: (listener) => revealNotifier.addListener(listener),
		reveal: () => revealNotifier.notifyListeners(),
	}
}
