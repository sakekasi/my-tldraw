import { describe, expect, it } from 'vitest'
import { MOTTLE_SIZE, SPECKS_TILE, mottlePixels, specksSvg } from 'src/plugin/app/components/speckled-paper'

describe('speckled paper', () => {
	it('draws the same specks every time', () => {
		expect(specksSvg()).toBe(specksSvg())
		expect(specksSvg(2)).not.toBe(specksSvg(1))
	})

	it('repeats specks that cross an edge at the opposite edge', () => {
		const offsets = [...specksSvg().matchAll(/translate\((\S+) (\S+)\)/g)].flatMap((m) => [
			m[1],
			m[2],
		])
		expect(offsets).toContain(String(SPECKS_TILE))
		expect(offsets).toContain(String(-SPECKS_TILE))
	})

	it('has a mottle whose opposite edges meet without a seam', () => {
		const pixels = mottlePixels()
		const alpha = (x: number, y: number) => pixels[(y * MOTTLE_SIZE + x) * 4 + 3]
		for (let i = 0; i < MOTTLE_SIZE; i++) {
			expect(Math.abs(alpha(0, i) - alpha(MOTTLE_SIZE - 1, i))).toBeLessThanOrEqual(6)
			expect(Math.abs(alpha(i, 0) - alpha(i, MOTTLE_SIZE - 1))).toBeLessThanOrEqual(6)
		}
	})
})
