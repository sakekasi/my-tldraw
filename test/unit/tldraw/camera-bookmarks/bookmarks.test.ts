import { describe, expect, it } from 'vitest'
import { clearBookmark, parseBookmarks, setBookmark, slotForKey } from 'src/tldraw/camera-bookmarks/bookmarks'

const camera = { x: 10, y: -20, z: 0.5 }

describe('parseBookmarks', () => {
	it('returns an empty map for missing or non-object meta', () => {
		expect(parseBookmarks(undefined)).toEqual({})
		expect(parseBookmarks(null)).toEqual({})
		expect(parseBookmarks('nope')).toEqual({})
	})

	it('keeps well formed entries and drops the rest', () => {
		expect(
			parseBookmarks({
				1: camera,
				2: { x: 1, y: 2 },
				3: { x: 1, y: 2, z: 'big' },
				7: camera,
				nope: camera,
			})
		).toEqual({ 1: camera })
	})

	it('round trips through JSON, which is how the meta is stored', () => {
		const bookmarks = setBookmark({}, 4, camera)
		expect(parseBookmarks(JSON.parse(JSON.stringify(bookmarks)))).toEqual(bookmarks)
	})
})

describe('setBookmark / clearBookmark', () => {
	it('stores only the camera fields and does not mutate', () => {
		const before = {}
		const after = setBookmark(before, 1, { ...camera, extra: 1 } as never)
		expect(after).toEqual({ 1: camera })
		expect(before).toEqual({})
	})

	it('overwrites an existing slot and leaves the others alone', () => {
		const bookmarks = setBookmark(setBookmark({}, 1, camera), 2, camera)
		expect(setBookmark(bookmarks, 1, { x: 0, y: 0, z: 1 })).toEqual({
			1: { x: 0, y: 0, z: 1 },
			2: camera,
		})
	})

	it('clears a slot without touching the others', () => {
		const bookmarks = setBookmark(setBookmark({}, 1, camera), 2, camera)
		expect(clearBookmark(bookmarks, 1)).toEqual({ 2: camera })
		expect(clearBookmark({}, 3)).toEqual({})
	})
})

describe('slotForKey', () => {
	it('maps the digit keys 1-5 and nothing else', () => {
		expect(slotForKey('1')).toBe(1)
		expect(slotForKey('5')).toBe(5)
		expect(slotForKey('0')).toBeUndefined()
		expect(slotForKey('6')).toBeUndefined()
		expect(slotForKey('a')).toBeUndefined()
		expect(slotForKey('')).toBeUndefined()
		expect(slotForKey(' ')).toBeUndefined()
	})
})
