import { describe, expect, it } from 'vitest'
import { insertLinkBlock } from 'src/plugin/document/markdown-layout'
import {
	blockIdFromAssetSrc,
	createInFlight,
	findAssetPathForBlockId,
	missingBlockIds,
	ORIGINAL_SRC_META_KEY,
	restoreBlockRefSrcs,
	stashBlockRefSrcs,
} from 'src/tldraw/asset-recovery'

const ID = '0bf522fc-c563-4a1c-a198-5cba5fd9c30a'
const OTHER = '04d9147c-230b-4de1-ab1d-9c7e9aa9ac6f'

describe('blockIdFromAssetSrc', () => {
	it('extracts the block id from a block ref src', () => {
		expect(blockIdFromAssetSrc(`asset:obsidian.blockref.${ID}`)).toBe(ID)
	})
	it('ignores other srcs', () => {
		expect(blockIdFromAssetSrc('asset:abc')).toBeUndefined()
		expect(blockIdFromAssetSrc('https://x/y.png')).toBeUndefined()
		expect(blockIdFromAssetSrc(null)).toBeUndefined()
		expect(blockIdFromAssetSrc('asset:obsidian.blockref.')).toBeUndefined()
	})
})

describe('findAssetPathForBlockId (fallback)', () => {
	it('finds the file whose name starts with the block id', () => {
		const paths = ['notes/a.md', `files/${OTHER}-x-png.png`, `files/${ID}-title-webp.webp`]
		expect(findAssetPathForBlockId(paths, ID)).toBe(`files/${ID}-title-webp.webp`)
	})
	it('prefers the attachment folder over other matches', () => {
		const paths = [`elsewhere/${ID}-copy.png`, `files/${ID}-orig.png`]
		expect(findAssetPathForBlockId(paths, ID, 'files')).toBe(`files/${ID}-orig.png`)
	})
	it('falls back to a match outside the attachment folder', () => {
		expect(findAssetPathForBlockId([`elsewhere/${ID}-copy.png`], ID)).toBe(`elsewhere/${ID}-copy.png`)
	})
	it('requires the dash after the id and a basename match', () => {
		expect(findAssetPathForBlockId([`files/${ID}.png`, `${ID}-dir/x.png`], ID)).toBeUndefined()
	})
})

describe('missingBlockIds (paste)', () => {
	const asset = (src: unknown) => ({ props: { src } })
	it('lists pasted block ref assets the note has no line for, once each', () => {
		const assets = [
			asset(`asset:obsidian.blockref.${ID}`),
			asset(`asset:obsidian.blockref.${ID}`),
			asset(`asset:obsidian.blockref.${OTHER}`),
			asset('asset:indexeddb'),
		]
		expect(missingBlockIds(assets, (id) => id === OTHER)).toEqual([ID])
	})
	it('produces a link line in the destination note in the existing format', () => {
		const note = '# tldraw Data\n\n## Links\n\n## Drawing\n\n```json\n```\n'
		const out = insertLinkBlock(note, { link: `![](files/${ID}-title-webp.webp)`, id: ID })
		expect(out).toContain(`## Links\n\n![](files/${ID}-title-webp.webp)\n^${ID}\n`)
	})
})

describe('createInFlight', () => {
	it('shares one recovery between concurrent callers and allows retry after', async () => {
		const run = createInFlight<number>()
		let calls = 0
		const job = () => Promise.resolve(++calls)
		const [a, b] = await Promise.all([run(ID, job), run(ID, job)])
		expect([a, b, calls]).toEqual([1, 1, 1])
		expect(await run(ID, job)).toBe(2)
	})
})

describe('copy/paste without duplicating vault files', () => {
	const src = `asset:obsidian.blockref.${ID}`
	const dataUrl = 'data:image/webp;base64,AAAA'
	const copied = { id: 'asset:1', props: { src: dataUrl }, meta: { keep: 1 } }

	it('stashes the original block ref src when copying', () => {
		const [out] = stashBlockRefSrcs(new Map([['asset:1', src]]), [copied])
		expect(out.props.src).toBe(dataUrl)
		expect(out.meta).toEqual({ keep: 1, [ORIGINAL_SRC_META_KEY]: src })
	})
	it('leaves non block ref assets alone', () => {
		const [out] = stashBlockRefSrcs(new Map([['asset:1', 'asset:idb']]), [copied])
		expect(out).toBe(copied)
	})
	it('restores the original src on paste when the file is in the vault', () => {
		const pasted = { ...copied, meta: { keep: 1, [ORIGINAL_SRC_META_KEY]: src } }
		const [out] = restoreBlockRefSrcs([pasted], (id) => id === ID)
		expect(out.props.src).toBe(src)
		expect(out.meta).toEqual({ keep: 1 })
	})
	it('keeps the data url (so it gets uploaded) when the file is missing', () => {
		const pasted = { ...copied, meta: { [ORIGINAL_SRC_META_KEY]: src } }
		const [out] = restoreBlockRefSrcs([pasted], () => false)
		expect(out.props.src).toBe(dataUrl)
		expect(out.meta).toEqual({})
	})
})
