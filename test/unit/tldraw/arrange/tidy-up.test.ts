import { describe, expect, it } from 'vitest'
import { tidyUp, TidyBox } from 'src/tldraw/arrange/tidy-up'

const box = (id: string, x: number, y: number, w = 100, h = 100): TidyBox => ({ id, x, y, w, h })

/** Merge the moves back over the input, so assertions can read the whole layout. */
function applied(boxes: TidyBox[], moves: { id: string; x: number; y: number }[]) {
	const byId = new Map(moves.map((m) => [m.id, m]))
	return boxes.map((b) => ({ ...b, ...(byId.get(b.id) ?? {}) }))
}

describe('tidyUp', () => {
	it('does nothing for fewer than two shapes', () => {
		expect(tidyUp([], 20)).toEqual([])
		expect(tidyUp([box('a', 0, 0)], 20)).toEqual([])
	})

	it('snaps a scattered 3x2 layout to an even grid, preserving reading order', () => {
		const boxes = [
			box('a', 0, 0),
			box('b', 130, 8),
			box('c', 255, -6),
			box('d', 10, 220),
			box('e', 125, 235),
			box('f', 262, 228),
		]

		const result = applied(boxes, tidyUp(boxes, 20))
		const [a, b, c, d, e, f] = result

		// Two rows of three, in the order they read left-to-right, top-to-bottom.
		expect(result.map((r) => r.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f'])
		// Rows are flush, columns line up, and the gaps are even.
		expect([a.y, b.y, c.y]).toEqual([a.y, a.y, a.y])
		expect([d.y, e.y, f.y]).toEqual([d.y, d.y, d.y])
		expect([d.x, e.x, f.x]).toEqual([a.x, b.x, c.x])
		expect(b.x - (a.x + 100)).toBe(c.x - (b.x + 100))
		// The grid keeps the selection's existing top-left corner.
		expect([a.x, a.y]).toEqual([0, -6])
	})

	it('evens out the gaps in a single row', () => {
		const boxes = [box('a', 0, 0), box('b', 150, 4), box('c', 400, 0)]

		const result = applied(boxes, tidyUp(boxes, 20))

		expect(result.map((b) => b.y)).toEqual([0, 0, 0])
		const gaps = [result[1].x - (result[0].x + 100), result[2].x - (result[1].x + 100)]
		expect(gaps[0]).toBe(gaps[1])
	})

	it('evens out the gaps in a single column and left-aligns it', () => {
		const boxes = [box('a', 0, 0), box('b', 30, 160), box('c', 12, 420)]

		const result = applied(boxes, tidyUp(boxes, 20))

		expect(result.map((b) => b.x)).toEqual([0, 0, 0])
		const gaps = [result[1].y - (result[0].y + 100), result[2].y - (result[1].y + 100)]
		expect(gaps[0]).toBe(gaps[1])
	})

	it('falls back to the default gap when the shapes overlap', () => {
		const boxes = [box('a', 0, 0), box('b', 40, 0), box('c', 80, 0)]

		const result = applied(boxes, tidyUp(boxes, 20))

		expect(result.map((b) => b.x)).toEqual([0, 120, 240])
	})

	it('sizes columns from the widest shape and centres shorter ones in their row', () => {
		const boxes = [
			box('a', 0, 0, 200, 100),
			box('b', 220, 0, 100, 60),
			box('d', 0, 150, 100, 100),
			box('e', 220, 150, 100, 100),
		]

		const result = applied(boxes, tidyUp(boxes, 20))

		// Column 0 is 200 wide, so column 1 starts at 200 + gap.
		expect(result.map((b) => b.x)).toEqual([0, 220, 0, 220])
		// 'b' is 60 tall in a 100-tall band, so it sits 20 down from the band top.
		expect(result.map((b) => b.y)).toEqual([0, 20, 150, 150])
	})
})
