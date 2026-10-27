import { describe, expect, it } from 'vitest'
import { getAnchoredPosition, getFitAxes } from 'src/tldraw/fit-to-content/fit-to-content'

describe('getFitAxes', () => {
	it('maps sides to width, top/bottom to height, corners to both', () => {
		expect(getFitAxes('left')).toEqual({ horizontal: true, vertical: false })
		expect(getFitAxes('bottom')).toEqual({ horizontal: false, vertical: true })
		expect(getFitAxes('top_right')).toEqual({ horizontal: true, vertical: true })
		expect(getFitAxes(undefined)).toBeUndefined()
	})
})

describe('getAnchoredPosition', () => {
	const shape = { x: 10, y: 20, rotation: 0 }
	const size = { w: 200, h: 100 }
	const newSize = { w: 120, h: 60 }

	it('keeps the origin when the right/bottom edge moves', () => {
		expect(getAnchoredPosition(shape, 'bottom_right', size, newSize)).toEqual({ x: 10, y: 20 })
	})

	it('shifts the origin so the right/bottom edge stays put', () => {
		expect(getAnchoredPosition(shape, 'top_left', size, newSize)).toEqual({ x: 90, y: 60 })
	})

	it('shifts along the rotated axis', () => {
		const p = getAnchoredPosition({ ...shape, rotation: Math.PI / 2 }, 'left', size, newSize)
		expect(p.x).toBeCloseTo(10)
		expect(p.y).toBeCloseTo(100)
	})
})
