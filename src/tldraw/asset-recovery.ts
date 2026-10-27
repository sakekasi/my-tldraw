// Recovering block ref assets whose link line is missing from the note, e.g. after shapes
// were pasted from another drawing. Kept free of `obsidian` imports so it can be tested in
// isolation.

const BLOCK_REF_SRC_PREFIX = 'asset:obsidian.blockref.'

/** The block id of an `asset:obsidian.blockref.<id>` src, or undefined for other srcs. */
export function blockIdFromAssetSrc(src: unknown): string | undefined {
	if (typeof src !== 'string' || !src.startsWith(BLOCK_REF_SRC_PREFIX)) return undefined
	return src.slice(BLOCK_REF_SRC_PREFIX.length) || undefined
}

function basename(path: string) {
	return path.slice(path.lastIndexOf('/') + 1)
}

/**
 * Find the stored asset file for a block id. Uploaded assets are named `<id>-<name>.<ext>`,
 * so the id survives in the filename even when the link line doesn't. Files in the
 * attachment folder win over matches elsewhere.
 */
export function findAssetPathForBlockId(
	paths: readonly string[],
	blockId: string,
	attachmentFolder = 'files'
): string | undefined {
	const matches = paths.filter((path) => basename(path).startsWith(`${blockId}-`))
	const folderPrefix = `${attachmentFolder.replace(/^\/+|\/+$/g, '')}/`
	return matches.find((path) => path.startsWith(folderPrefix)) ?? matches.at(0)
}

/** Block ids used by the given asset records that the note has no link line for. */
export function missingBlockIds(
	assets: readonly { props?: { src?: unknown } }[],
	hasBlock: (id: string) => boolean
): string[] {
	const ids = assets
		.map((asset) => blockIdFromAssetSrc(asset.props?.src))
		.filter((id): id is string => id !== undefined)
		.filter((id) => !hasBlock(id))
	return [...new Set(ids)]
}

/**
 * Dedupe concurrent recoveries of the same key: callers share one in-flight promise, and
 * the key is forgotten once it settles so a failed recovery can be retried later.
 */
export function createInFlight<T>() {
	const inFlight = new Map<string, Promise<T>>()
	return (key: string, run: () => Promise<T>): Promise<T> => {
		const existing = inFlight.get(key)
		if (existing) return existing
		const promise = run().finally(() => inFlight.delete(key))
		inFlight.set(key, promise)
		return promise
	}
}

/** Asset meta key holding a copied asset's original block ref src. */
export const ORIGINAL_SRC_META_KEY = 'obsidianBlockRefSrc'

interface ClipboardAsset {
	id: string
	props: { src?: string | null }
	meta: Record<string, unknown>
}

/**
 * Copying replaces asset srcs with data urls so other apps can paste the image. Remember
 * each block ref asset's original src in its meta so a paste within the vault can reuse it.
 */
export function stashBlockRefSrcs<T extends ClipboardAsset>(
	originals: ReadonlyMap<string, string | null | undefined>,
	assets: T[]
): T[] {
	return assets.map((asset) => {
		const src = originals.get(asset.id)
		if (!blockIdFromAssetSrc(src) || src === asset.props.src) return asset
		return { ...asset, meta: { ...asset.meta, [ORIGINAL_SRC_META_KEY]: src } }
	})
}

/**
 * On paste, point assets back at their original vault file when it still exists, so the
 * image is linked rather than uploaded again as a duplicate. Others keep their data url.
 */
export function restoreBlockRefSrcs<T extends ClipboardAsset>(
	assets: T[],
	exists: (blockId: string) => boolean
): T[] {
	return assets.map((asset) => {
		const { [ORIGINAL_SRC_META_KEY]: original, ...meta } = asset.meta
		const blockId = blockIdFromAssetSrc(original)
		if (!blockId) return asset
		if (!exists(blockId)) return { ...asset, meta }
		return { ...asset, meta, props: { ...asset.props, src: original as string } }
	})
}
