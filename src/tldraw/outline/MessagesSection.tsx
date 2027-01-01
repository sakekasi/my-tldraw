import * as React from 'react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { Editor, TLShape, useEditor } from 'tldraw'
import { IconButton } from './controls'
import { Icon } from './icons'

/** One document message, already reduced to what the outline shows. */
export interface OutlineMessage {
	key: string
	/** Short label, e.g. the block id. */
	title: string
	detail: string
	/** The asset src the message is about; clicking the row shows the shapes that use it. */
	assetSrc?: string
	onGoTo?: () => void
	onDismiss: () => void
}

/** A live list of messages, e.g. the document's asset block reference errors. */
export interface OutlineMessagesSource {
	getAll: () => OutlineMessage[]
	subscribe: (listener: () => void) => () => void
	dismissAll(): void
	/** Called by the view-header messages button; the panel expands and reveals the section. */
	onRevealRequest(listener: () => void): () => void
}

function shapesUsingAsset(editor: Editor, assetSrc: string): TLShape[] {
	const assetIds = new Set(
		editor
			.getAssets()
			// Stored srcs may carry tldraw's `asset:` prefix, e.g. `asset:obsidian.blockref.<id>`.
			.filter((a) => a.props.src === assetSrc || a.props.src?.endsWith(`:${assetSrc}`))
			.map((a) => a.id)
	)
	if (assetIds.size === 0) return []
	return editor.getPages().flatMap((page) =>
		[...editor.getPageShapeIds(page.id)]
			.map((id) => editor.getShape(id))
			.filter((shape): shape is TLShape => {
				const assetId = (shape?.props as { assetId?: unknown } | undefined)?.assetId
				return typeof assetId === 'string' && assetIds.has(assetId as never)
			})
	)
}

/** Selects the shapes using the message's asset and moves the camera to them. */
function showMessageShapes(editor: Editor, assetSrc: string) {
	const shapes = shapesUsingAsset(editor, assetSrc)
	if (shapes.length === 0) return
	const pageId = editor.getAncestorPageId(shapes[0])
	if (pageId && pageId !== editor.getCurrentPageId()) editor.setCurrentPage(pageId)
	const onPage = shapes.filter((s) => editor.getAncestorPageId(s) === editor.getCurrentPageId())
	editor.select(...onPage.map((s) => s.id))
	editor.zoomToSelection({ animation: { duration: 300 } })
}

export function MessagesSection({
	source,
	revealRequest,
}: {
	source: OutlineMessagesSource
	revealRequest: number
}) {
	const editor = useEditor()
	const messages = useSyncExternalStore(source.subscribe, source.getAll)
	const ref = useRef<HTMLElement>(null)

	useEffect(() => {
		if (!revealRequest) return
		const el = ref.current
		if (!el) return
		el.scrollIntoView({ block: 'nearest' })
		el.classList.remove('is-revealed')
		// Restart the flash animation on repeated reveals.
		void el.offsetWidth
		el.classList.add('is-revealed')
	}, [revealRequest])

	if (messages.length === 0) return null

	return (
		<section ref={ref} className="ptl-outline-section ptl-outline-messages">
			<div className="ptl-outline-section__header">
				<span className="ptl-outline-section__title">
					Messages <span className="ptl-outline-messages__count">{messages.length}</span>
				</span>
				{messages.length > 1 && (
					<IconButton title="Dismiss all" onClick={() => source.dismissAll()}>
						<Icon.Close />
					</IconButton>
				)}
			</div>
			<div className="ptl-outline-list" role="list" aria-label="Messages">
				{messages.map((message) => (
					<div
						key={message.key}
						role="listitem"
						className={`ptl-outline-message ${message.assetSrc ? 'is-clickable' : ''}`}
						title={message.assetSrc ? 'Show on canvas' : undefined}
						onClick={() => {
							if (!message.assetSrc) return
							showMessageShapes(editor, message.assetSrc)
						}}
					>
						<Icon.Warning />
						<div className="ptl-outline-message__body">
							<div className="ptl-outline-message__title">{message.title}</div>
							<div className="ptl-outline-message__detail">{message.detail}</div>
							{message.onGoTo && (
								<button
									type="button"
									className="ptl-outline-message__link"
									onClick={(e) => {
										e.stopPropagation()
										message.onGoTo?.()
									}}
								>
									Go to block
								</button>
							)}
						</div>
						<IconButton
							title="Dismiss"
							onClick={(e) => {
								e.stopPropagation()
								message.onDismiss()
							}}
						>
							<Icon.Close />
						</IconButton>
					</div>
				))}
			</div>
		</section>
	)
}
