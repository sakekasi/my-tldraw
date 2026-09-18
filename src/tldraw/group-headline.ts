/**
 * Picks the "headline" of an unnamed group: the one direct child whose text is drawn larger
 * than every other child's. Pure, so it works both from the editor and from stored records.
 */

export interface HeadlineCandidate {
	text?: string
	/** tldraw font size: 'xs' | 's' | 'm' | 'l' | 'xl'. */
	size?: unknown
	scale?: unknown
}

// Only the relative order matters.
const SIZE_RANK: Record<string, number> = { xs: 0, s: 1, m: 2, l: 3, xl: 4 }

/** The text of the uniquely largest child, or undefined when no child has text or the largest is a tie. */
export function pickHeadline(children: HeadlineCandidate[]): string | undefined {
	const weighted = children
		.filter((c) => !!c.text?.trim() && typeof c.size === 'string' && c.size in SIZE_RANK)
		.map((c) => ({
			text: c.text!.trim(),
			weight: SIZE_RANK[c.size as string] * (typeof c.scale === 'number' ? c.scale : 1),
		}))
	if (weighted.length === 0) return undefined
	const max = weighted.reduce((m, c) => Math.max(m, c.weight), 0)
	const top = weighted.filter((c) => c.weight === max)
	if (top.length !== 1) return undefined
	return top[0].text
}
