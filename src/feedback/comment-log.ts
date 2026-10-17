import { FeedbackComment, FeedbackLogEvent } from './types'

/** Folds the append-only event log into the current comments, oldest first. */
export function foldLog(events: FeedbackLogEvent[]): FeedbackComment[] {
	const byId = events.reduce((acc, event) => {
		if (event.type === 'comment') {
			acc.set(event.comment.id, { ...event.comment, status: 'open' })
			return acc
		}
		const existing = acc.get(event.id)
		if (!existing) return acc
		acc.set(event.id, {
			...existing,
			status: 'resolved',
			resolution: { at: event.at, note: event.note },
		})
		return acc
	}, new Map<string, FeedbackComment>())
	return [...byId.values()]
}

export function serializeEvent(event: FeedbackLogEvent) {
	return JSON.stringify(event) + '\n'
}

/** Parses comments.jsonl, skipping blank or corrupt lines (e.g. a write cut off mid-line). */
export function parseLog(text: string): FeedbackLogEvent[] {
	return text
		.split('\n')
		.filter((line) => line.trim() !== '')
		.flatMap((line) => {
			try {
				return [JSON.parse(line) as FeedbackLogEvent]
			} catch {
				return []
			}
		})
}

/** Sortable, filesystem-safe id, e.g. "fb-20261016-142301-a3f9". */
export function createCommentId(now = new Date(), random = Math.random) {
	const stamp = now.toISOString().replace(/[-:]/g, '').replace('T', '-').replace(/\..*$/, '')
	const suffix = Math.floor(random() * 0xffff)
		.toString(16)
		.padStart(4, '0')
	return `fb-${stamp}-${suffix}`
}

/** A short line for list views: status, id, and the start of the comment. */
export function summarizeComment(comment: FeedbackComment) {
	const where =
		comment.anchor.kind === 'canvas'
			? `canvas ${comment.anchor.filePath ?? ''} (${comment.anchor.shapeIds.length} shapes)`
			: `ui ${comment.anchor.componentName ?? comment.anchor.selector}`
	return {
		id: comment.id,
		status: comment.status,
		createdAt: comment.createdAt,
		where: where.trim(),
		text: comment.text,
		resolution: comment.resolution?.note,
	}
}
