import * as React from 'react'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { IconButton } from './controls'
import { Icon } from './icons'

/** One document message, already reduced to what the outline shows. */
export interface OutlineMessage {
	key: string
	/** Short label, e.g. the block id. */
	title: string
	detail: string
	onGoTo?: () => void
	onDismiss: () => void
}

/** A live list of messages, e.g. the document's asset block reference errors. */
export interface OutlineMessagesSource {
	getAll(): OutlineMessage[]
	subscribe(listener: () => void): () => void
	dismissAll(): void
	/** Called by the view-header messages button; the panel expands and reveals the section. */
	onRevealRequest(listener: () => void): () => void
}

export function MessagesSection({
	source,
	revealRequest,
}: {
	source: OutlineMessagesSource
	revealRequest: number
}) {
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
					<div key={message.key} role="listitem" className="ptl-outline-message">
						<Icon.Warning />
						<div className="ptl-outline-message__body">
							<div className="ptl-outline-message__title">{message.title}</div>
							<div className="ptl-outline-message__detail">{message.detail}</div>
							{message.onGoTo && (
								<button
									type="button"
									className="ptl-outline-message__link"
									onClick={message.onGoTo}
								>
									Go to block
								</button>
							)}
						</div>
						<IconButton title="Dismiss" onClick={message.onDismiss}>
							<Icon.Close />
						</IconButton>
					</div>
				))}
			</div>
		</section>
	)
}
