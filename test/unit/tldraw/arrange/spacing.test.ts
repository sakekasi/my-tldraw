import { describe, expect, it } from 'vitest'
import { measureSpacing, setSpacing } from 'src/tldraw/arrange/spacing'
import { TidyBox } from 'src/tldraw/arrange/tidy-up'

const box = (id: string, x: number, y: number, w = 100, h = 100): TidyBox => ({ id, x, y, w, h })

function applied(boxes: TidyBox[], moves: { id: string; x: number; y: number }[]) {
	const byId = new Map(moves.map((m) => [m.id, m]))
	return boxes.map((b) => ({ ...b, ...(byId.get(b.id) ?? {}) }))
}

describe('measureSpacing', () => {
	it('has nothing to say about fewer than two shapes', () => {
		expect(measureSpacing([box('a', 0, 0)])).toEqual({ horizontal: null, vertical: null })
	})

	it('reads an even row, with no vertical spacing', () => {
		const boxes = [box('a', 0, 0), box('b', 120, 5), box('c', 240, -5)]
		expect(measureSpacing(boxes)).toEqual({ horizontal: 20, vertical: null })
	})

	it('reads an even column, with no horizontal spacing', () => {
		const boxes = [box('a', 0, 0), box('b', 10, 130), box('c', 0, 260)]
		expect(measureSpacing(boxes)).toEqual({ horizontal: null, vertical: 30 })
	})

	it('reads both gaps of an even grid', () => {
		const boxes = [box('a', 0, 0), box('b', 140, 0), box('c', 0, 150), box('d', 140, 150)]
		expect(measureSpacing(boxes)).toEqual({ horizontal: 40, vertical: 50 })
	})

	it('reports uneven gaps as mixed', () => {
		const boxes = [box('a', 0, 0), box('b', 120, 0), box('c', 300, 0)]
		expect(measureSpacing(boxes).horizontal).toBe('mixed')
	})

	it('treats an overlap as a gap of its own, not as missing', () => {
		const boxes = [box('a', 0, 0), box('b', 80, 0), box('c', 200, 0)]
		expect(measureSpacing(boxes).horizontal).toBe('mixed')
	})
})

describe('setSpacing', () => {
	it('packs each row after its leftmost shape', () => {
		const boxes = [box('a', 10, 0), box('b', 120, 3), box('c', 300, 0, 50)]
		const result = applied(boxes, setSpacing(boxes, 'horizontal', 16))
		expect(result.map((b) => [b.x, b.y])).toEqual([
			[10, 0],
			[126, 3],
			[242, 0],
		])
		expect(measureSpacing(result).horizontal).toBe(16)
	})

	it('moves rows down as a whole, leaving x alone', () => {
		const boxes = [box('a', 0, 0), box('b', 140, 10), box('c', 5, 200), box('d', 140, 400)]
		const result = applied(boxes, setSpacing(boxes, 'vertical', 20))
		expect(measureSpacing(result).vertical).toBe(20)
		expect(result.map((b) => b.x)).toEqual([0, 140, 5, 140])
		// Row one's internal offset survives.
		expect(result[1].y - result[0].y).toBe(10)
	})

	it('reports only shapes that moved', () => {
		const boxes = [box('a', 0, 0), box('b', 120, 0)]
		expect(setSpacing(boxes, 'horizontal', 20)).toEqual([])
	})
})
