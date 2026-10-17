import type { BoxModel, TLCamera, TLRecord, TLShapeId, TLStoreSnapshot } from 'tldraw'

/**
 * A feedback comment: what you said, where it belongs (anchor), and the app as it was when you
 * said it (snapshot). Think of the running plugin as an artifact you can leave comments on.
 */
export interface FeedbackComment {
	id: string
	createdAt: string
	text: string
	anchor: FeedbackAnchor
	snapshot: FeedbackSnapshot
	status: 'open' | 'resolved'
	resolution?: { at: string; note: string }
}

/** Where the comment belongs, so its badge can re-attach after the view re-renders or reopens. */
export type FeedbackAnchor = CanvasAnchor | UiAnchor

export interface CanvasAnchor {
	kind: 'canvas'
	filePath?: string
	pageId: string
	shapeIds: TLShapeId[]
	/** The marked region in page space, used when the shapes are gone or none were hit. */
	pageBounds: BoxModel
}

export interface UiAnchor {
	kind: 'ui'
	selector: string
	componentName?: string
	/** The marked region in screen space, used when the element can't be found again. */
	screenBounds: BoxModel
}

/** Everything about the app at the moment the comment was made. Frozen; never updated. */
export interface FeedbackSnapshot {
	/** Lasso outline in screen space, as drawn. */
	lasso: { x: number; y: number }[]
	screenBounds: BoxModel
	viewport: { width: number; height: number; devicePixelRatio: number }
	theme: 'light' | 'dark'
	pluginVersion?: string
	gitCommit?: string
	editor?: EditorState
	dom?: DomInfo
	console: ConsoleEntry[]
}

export interface EditorState {
	filePath?: string
	pageId: string
	pageName: string
	camera: TLCamera
	currentToolId: string
	selectedShapeIds: TLShapeId[]
	/** Records for the anchored shapes plus their parents, children, and bindings. */
	records: TLRecord[]
}

export interface DomInfo {
	selector: string
	componentName?: string
	/** Ancestors from the element up to the document, e.g. ['div.tlui-toolbar', 'button[data-testid=…]']. */
	path: string[]
	outerHtml: string
}

export interface ConsoleEntry {
	at: string
	level: 'log' | 'info' | 'warn' | 'error' | 'debug' | 'uncaught' | 'unhandledrejection'
	message: string
	stack?: string
}

/** Binary attachments written next to the comment. */
export interface FeedbackAttachments {
	regionPng?: Blob
	fullPng?: Blob
	store?: TLStoreSnapshot
}

/** One line of comments.jsonl. The log is append-only: resolving adds an event, never rewrites. */
export type FeedbackLogEvent =
	| { type: 'comment'; comment: Omit<FeedbackComment, 'status' | 'resolution'> }
	| { type: 'resolve'; id: string; at: string; note: string }
