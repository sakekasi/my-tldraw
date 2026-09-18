/**
 * Figma-style "tidy up": infer the rows implied by where shapes currently sit, keep their
 * reading order, then snap everything onto a grid with even gaps.
 *
 * Pure geometry so it can be unit tested without an editor.
 */

export interface TidyBox {
	id: string
	x: number
	y: number
	w: number
	h: number
}

export interface TidyResult {
	id: string
	x: number
	y: number
}

/** Positions closer than this are treated as unchanged, so we don't churn the store. */
export const EPSILON = 0.01

function median(values: number[]) {
	if (values.length === 0) return undefined
	const sorted = [...values].sort((a, b) => a - b)
	const mid = Math.floor(sorted.length / 2)
	if (sorted.length % 2 === 1) return sorted[mid]
	return (sorted[mid - 1] + sorted[mid]) / 2
}

/**
 * The gap to tidy to. We take the tightest gap the artist already drew rather than an
 * average: it gives a predictable, snug result instead of a fractional in-between value.
 */
function tightestGap(gaps: number[], fallback: number) {
	if (gaps.length === 0) return fallback
	return Math.min(...gaps)
}

/**
 * Group boxes into rows. Two boxes share a row when their vertical centres are within half
 * the row's typical height of each other — the same "does this look like a row?" judgement
 * you'd make by eye.
 */
export function clusterRows(boxes: TidyBox[]): TidyBox[][] {
	const byCentreY = [...boxes].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2))

	return byCentreY.reduce<TidyBox[][]>((rows, box) => {
		const current = rows.at(-1)
		if (!current) return [[box]]

		const rowCentre = median(current.map((b) => b.y + b.h / 2))!
		const tolerance = median(current.map((b) => b.h))! / 2
		if (Math.abs(box.y + box.h / 2 - rowCentre) <= tolerance) {
			current.push(box)
			return rows
		}
		return [...rows, [box]]
	}, [])
}

/** Gaps between consecutive items along one axis, ignoring overlaps (which have no gap). */
export function gapsBetween(edges: { start: number; size: number }[]) {
	return edges
		.slice(1)
		.map((edge, i) => edge.start - (edges[i].start + edges[i].size))
		.filter((gap) => gap > 0)
}

/**
 * @param boxes - Axis-aligned page-space bounds of the shapes to tidy.
 * @param defaultGap - Gap to use when the current layout implies none (e.g. shapes overlap).
 * @returns The new top-left for every box that actually moved.
 */
export function tidyUp(boxes: TidyBox[], defaultGap: number): TidyResult[] {
	if (boxes.length < 2) return []

	const rows = clusterRows(boxes).map((row) =>
		[...row].sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2))
	)

	const horizontalGaps = rows.flatMap((row) =>
		gapsBetween(row.map((b) => ({ start: b.x, size: b.w })))
	)
	const rowBands = rows.map((row) => ({
		start: Math.min(...row.map((b) => b.y)),
		size: Math.max(...row.map((b) => b.y + b.h)) - Math.min(...row.map((b) => b.y)),
	}))
	const verticalGaps = gapsBetween(rowBands)

	const hGap = tightestGap(horizontalGaps, defaultGap)
	const vGap = tightestGap(verticalGaps, defaultGap)

	// Column widths come from the widest box in each column, so columns line up across rows.
	const columnCount = Math.max(...rows.map((row) => row.length))
	const columnWidths = Array.from({ length: columnCount }, (_, i) =>
		Math.max(...rows.map((row) => row[i]?.w ?? 0))
	)
	const columnOffsets = columnWidths.reduce<number[]>(
		(offsets, width, i) => [...offsets, offsets[i] + width + hGap],
		[0]
	)

	// Anchor the grid at the selection's existing top-left so it stays put on screen.
	const originX = Math.min(...boxes.map((b) => b.x))
	const originY = Math.min(...boxes.map((b) => b.y))

	const placed = rows.reduce<{ y: number; results: TidyResult[] }>(
		(acc, row) => {
			const bandHeight = Math.max(...row.map((b) => b.h))
			const results = row.map((box, i) => ({
				id: box.id,
				x: originX + columnOffsets[i],
				// Centre each box in its band, so mixed heights read as one row.
				y: acc.y + (bandHeight - box.h) / 2,
			}))
			return { y: acc.y + bandHeight + vGap, results: [...acc.results, ...results] }
		},
		{ y: originY, results: [] }
	).results

	const byId = new Map(boxes.map((b) => [b.id, b]))
	return placed.filter((p) => {
		const box = byId.get(p.id)!
		return Math.abs(box.x - p.x) > EPSILON || Math.abs(box.y - p.y) > EPSILON
	})
}
