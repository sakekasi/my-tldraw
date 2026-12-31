import type { Annotation } from './model'
// DOM Range offsets and String.slice both count UTF-16 code units.
export function locate(
	a: Pick<Annotation, 'quote' | 'range'> & Partial<Annotation>,
	text: string,
	revision: number
) {
	if (!a.quote) return
	if (revision === a.sourceRevision && text.slice(a.range.start, a.range.end) === a.quote)
		return a.range.start
	const matches: number[] = []
	for (let i = text.indexOf(a.quote); i !== -1; i = text.indexOf(a.quote, i + 1)) matches.push(i)
	if (matches.length === 1) return matches[0]
	const contextual = matches.filter(
		(i) =>
			text.slice(0, i).endsWith(a.prefix ?? '') &&
			text.startsWith(a.suffix ?? '', i + a.quote.length)
	)
	if (contextual.length === 1) return contextual[0]
}
