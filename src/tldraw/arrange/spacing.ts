/**
 * Figma-style spacing: read the gap between shapes along each axis, and set it.
 *
 * Works on the same implied grid tidy up does — rows by vertical centre, left to right
 * within a row — so a tidied grid reports one horizontal and one vertical gap.
 *
 * Pure geometry so it can be unit tested without an editor.
 */
import { clusterRows, EPSILON, TidyBox, TidyResult } from './tidy-up'

export type SpacingAxis = 'horizontal' | 'vertical'

/** A gap in page units, `'mixed'` when the gaps differ, or `null` when the axis has none. */
export type SpacingValue = number | 'mixed' | null

export interface Spacing {
	horizontal: SpacingValue
	vertical: SpacingValue
}

/** Gaps closer than this count as equal, so float noise from moves doesn't read as mixed. */
const TOLERANCE = 0.5

interface Band {
	start: number
	size: number
}

/** Gaps between consecutive bands, overlaps included as negative gaps. */
function rawGaps(bands: Band[]) {
	return bands.slice(1).map((band, i) => band.start - (bands[i].start + bands[i].size))
}

function summarise(gaps: number[]): SpacingValue {
	if (gaps.length === 0) return null
	const min = Math.min(...gaps)
	const max = Math.max(...gaps)
	if (max - min > TOLERANCE) return 'mixed'
	return Math.round((min + max) / 2)
}

function sortedRows(boxes: TidyBox[]) {
	return clusterRows(boxes).map((row) => [...row].sort((a, b) => a.x + a.w / 2 - (b.x + b.w / 2)))
}

function rowBand(row: TidyBox[]): Band {
	const start = Math.min(...row.map((b) => b.y))
	return { start, size: Math.max(...row.map((b) => b.y + b.h)) - start }
}

export function measureSpacing(boxes: TidyBox[]): Spacing {
	if (boxes.length < 2) return { horizontal: null, vertical: null }

	const rows = sortedRows(boxes)
	return {
		horizontal: summarise(rows.flatMap((row) => rawGaps(row.map((b) => ({ start: b.x, size: b.w }))))),
		vertical: summarise(rawGaps(rows.map(rowBand))),
	}
}

/**
 * Lay the boxes out with `gap` between them along one axis. Horizontally, each row keeps
 * its leftmost box and packs the rest after it; vertically, the top row stays put and each
 * row below moves as a whole. The other axis is left untouched.
 *
 * @returns The new top-left for every box that actually moved.
 */
export function setSpacing(boxes: TidyBox[], axis: SpacingAxis, gap: number): TidyResult[] {
	if (boxes.length < 2) return []

	const rows = sortedRows(boxes)
	const placed = axis === 'horizontal' ? spaceAcross(rows, gap) : spaceDown(rows, gap)

	const byId = new Map(boxes.map((b) => [b.id, b]))
	return placed.filter((p) => {
		const box = byId.get(p.id)!
		return Math.abs(box.x - p.x) > EPSILON || Math.abs(box.y - p.y) > EPSILON
	})
}

function spaceAcross(rows: TidyBox[][], gap: number): TidyResult[] {
	return rows.flatMap(
		(row) =>
			row.reduce<{ x: number; results: TidyResult[] }>(
				(acc, box) => ({
					x: acc.x + box.w + gap,
					results: [...acc.results, { id: box.id, x: acc.x, y: box.y }],
				}),
				{ x: row[0].x, results: [] }
			).results
	)
}

function spaceDown(rows: TidyBox[][], gap: number): TidyResult[] {
	return rows.reduce<{ y: number; results: TidyResult[] }>(
		(acc, row) => {
			const band = rowBand(row)
			const dy = acc.y - band.start
			const results = row.map((box) => ({ id: box.id, x: box.x, y: box.y + dy }))
			return { y: acc.y + band.size + gap, results: [...acc.results, ...results] }
		},
		{ y: rowBand(rows[0]).start, results: [] }
	).results
}
