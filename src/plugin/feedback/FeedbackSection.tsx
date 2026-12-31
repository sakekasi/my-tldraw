import * as React from 'react'
import { useCallback, useState, useSyncExternalStore } from 'react'
import { Editor, TLPageId, useEditor } from 'tldraw'
import { FeedbackStore } from './store'
import { FeedbackComment } from './types'

type Filter = 'all' | FeedbackComment['status']
const FILTERS: Filter[] = ['open', 'resolved', 'all']

export interface FeedbackSectionProps {
	store: FeedbackStore
	/** The file this canvas shows; comments anchored here can be jumped to. */
	filePath?: string
}

/**
 * Outline-panel section listing feedback comments, newest first, with their resolution notes.
 * Clicking a comment anchored on this canvas moves the camera to it.
 */
export function FeedbackSection({ store, filePath }: FeedbackSectionProps) {
	const editor = useEditor()
	const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store])
	const comments = useSyncExternalStore(subscribe, () => store.list())
	const [filter, setFilter] = useState<Filter>('resolved')
	const shown = comments
		.filter((c) => filter === 'all' || c.status === filter)
		.slice()
		.reverse()

	return (
		<section className="ptl-outline-section ptl-outline-feedback">
			<div className="ptl-outline-section__header">
				<span className="ptl-outline-section__title">Feedback</span>
				<div className="ptl-outline-feedback__filters" role="tablist">
					{FILTERS.map((f) => (
						<button
							key={f}
							role="tab"
							aria-selected={f === filter}
							className={`ptl-outline-feedback__filter ${f === filter ? 'is-active' : ''}`}
							onClick={() => setFilter(f)}
						>
							{f} {f === 'all' ? comments.length : comments.filter((c) => c.status === f).length}
						</button>
					))}
				</div>
			</div>
			<div className="ptl-outline-list" role="list" aria-label="Feedback">
				{shown.length === 0 && (
					<div className="ptl-outline-empty">No {filter === 'all' ? '' : filter} comments</div>
				)}
				{shown.map((comment) => (
					<FeedbackRow key={comment.id} comment={comment} editor={editor} filePath={filePath} />
				))}
			</div>
		</section>
	)
}

function FeedbackRow({
	comment,
	editor,
	filePath,
}: {
	comment: FeedbackComment
	editor: Editor
	filePath?: string
}) {
	const here = isOnThisCanvas(editor, comment, filePath)
	return (
		<div
			role="listitem"
			className={`ptl-outline-feedback-row ${here ? 'is-jumpable' : ''}`}
			data-status={comment.status}
			title={here ? 'Show on canvas' : locationLabel(comment)}
			onClick={() => {
				if (here) jumpTo(editor, comment)
			}}
		>
			<div className="ptl-outline-feedback-row__head">
				<span className="ptl-outline-feedback-row__status">
					{comment.status === 'open' ? '●' : '✓'}
				</span>
				<span className="ptl-outline-feedback-row__text">{comment.text}</span>
			</div>
			{comment.resolution && (
				<div className="ptl-outline-feedback-row__note">{comment.resolution.note}</div>
			)}
			<div className="ptl-outline-feedback-row__meta">
				{relativeTime(comment.resolution?.at ?? comment.createdAt)}
				{!here && ` · ${locationLabel(comment)}`}
			</div>
		</div>
	)
}

export function isOnThisCanvas(editor: Editor, comment: FeedbackComment, filePath?: string) {
	const { anchor } = comment
	if (anchor.kind !== 'canvas') return false
	if (anchor.filePath !== filePath) return false
	return editor.getPage(anchor.pageId as TLPageId) !== undefined
}

function jumpTo(editor: Editor, comment: FeedbackComment) {
	const { anchor } = comment
	if (anchor.kind !== 'canvas') return
	const pageId = anchor.pageId as TLPageId
	if (editor.getCurrentPageId() !== pageId) editor.setCurrentPage(pageId)
	const live = anchor.shapeIds.filter((id) => editor.getShape(id))
	const bounds = live.length > 0 ? editor.getShapesPageBounds(live) : undefined
	editor.zoomToBounds(bounds ?? anchor.pageBounds, {
		inset: 64,
		targetZoom: 1,
		animation: { duration: 220 },
	})
	if (live.length > 0) editor.select(...live)
}

function locationLabel(comment: FeedbackComment) {
	const { anchor } = comment
	if (anchor.kind === 'ui') return anchor.componentName ?? 'UI'
	return anchor.filePath?.split('/').pop() ?? 'another canvas'
}

function relativeTime(iso: string, now = Date.now()) {
	const seconds = Math.round((now - new Date(iso).getTime()) / 1000)
	if (seconds < 60) return 'just now'
	if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
	if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
	return new Date(iso).toLocaleDateString()
}
