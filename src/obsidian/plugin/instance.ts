import { App, BlockCache } from 'obsidian'
import { createSetStore } from 'src/lib/stores'
import { AuditSessionManager } from './AuditSessionManager'
import { MainDataMessages } from './TLDataDocumentStoreManager'

export interface DocumentMessagesButton {
	key: string
	actionEl: HTMLElement
	messages: MainDataMessages
}

export interface AssetEntry {
	blockCache: BlockCache
}

export default class TldrawInObsidianPluginInstance {
	readonly auditSessionManager: AuditSessionManager<AssetEntry>

	readonly stores = Object.freeze({
		documentMessages: createSetStore<DocumentMessagesButton>(),
	})

	constructor(public readonly app: App) {
		this.auditSessionManager = new AuditSessionManager(app)
	}

	dispose() {
		// Cleanup if necessary
	}

	registerDocumentMessagesAction({
		key,
		messages,
		actionEl,
	}: DocumentMessagesButton) {
		const dmb = {
			key,
			messages,
			actionEl,
		} satisfies DocumentMessagesButton as DocumentMessagesButton
		const store = this.stores.documentMessages
		store.add(dmb)
		return {
			unregister: () => store.remove(dmb),
		}
	}
}
