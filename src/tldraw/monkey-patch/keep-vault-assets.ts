import { Editor, TLAsset, TLContent } from 'tldraw'
import { restoreBlockRefSrcs, stashBlockRefSrcs } from '../asset-recovery'

/**
 * Paste images that already live in the vault as links to the same file instead of
 * uploading a copy. tldraw turns copied assets into data urls; we keep the original src
 * alongside and restore it on paste when the file can be found.
 */
export function keepVaultAssetsOnPaste(editor: Editor, exists: (blockId: string) => boolean) {
	const resolve = editor.resolveAssetsInContent.bind(editor)
	const put = editor.putContentOntoCurrentPage.bind(editor)

	editor.resolveAssetsInContent = async (content: TLContent | undefined) => {
		const originals = new Map(content?.assets.map((asset) => [asset.id, asset.props.src]) ?? [])
		const resolved = await resolve(content)
		if (!resolved) return resolved
		resolved.assets = stashBlockRefSrcs(originals, resolved.assets as TLAsset[]) as TLAsset[]
		return resolved
	}

	editor.putContentOntoCurrentPage = (content, options) => {
		const assets = restoreBlockRefSrcs(content.assets as TLAsset[], exists) as TLAsset[]
		return put({ ...content, assets }, options)
	}
}
