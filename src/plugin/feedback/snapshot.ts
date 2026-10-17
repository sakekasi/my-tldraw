import { BoxModel, Editor, TLRecord, TLShapeId } from 'tldraw'
import { createCommentId } from './comment-log'
import { ConsoleCapture } from './console-capture'
import { cropPng, exportShapesPng, ScreenshotProvider } from './screenshot'
import {
	buildSelector,
	domPath,
	EditorRegistry,
	elementForBox,
	pickShapesInScreenBox,
	reactComponentName,
	RegisteredEditor,
} from './targets'
import { DomInfo, EditorState, FeedbackAnchor, FeedbackAttachments, FeedbackComment } from './types'

export interface CaptureContext {
	registry: EditorRegistry
	console: ConsoleCapture
	screenshots?: ScreenshotProvider
	pluginVersion?: string
	/** Read per comment, since the code changes while you leave feedback. */
	getGitCommit?: () => string | undefined
	/** Store snapshots bigger than this are skipped. */
	maxStoreBytes?: number
}

/** What the overlay has after you finish marking, before you type the comment. */
export interface PendingCapture {
	lasso: { x: number; y: number }[]
	screenBox: BoxModel
	anchor: FeedbackAnchor
	target: RegisteredEditor | undefined
	/** Editor whose state goes in the snapshot: the canvas marked, else the view containing the mark. */
	contextEditor: RegisteredEditor | undefined
	element: Element | undefined
	attachments: FeedbackAttachments
	capturedAt: Date
}

const DEFAULT_MAX_STORE_BYTES = 5_000_000

/**
 * Resolves what the mark points at and takes the screenshots right away, while the screen still
 * matches what you marked. The comment text gets added later by {@link finishCapture}.
 */
export async function beginCapture(
	ctx: CaptureContext,
	lasso: { x: number; y: number }[],
	screenBox: BoxModel,
	overlayRoot: Element
): Promise<PendingCapture> {
	const doc = overlayRoot.ownerDocument
	const win = doc.defaultView ?? window
	const element = elementForBox(doc, screenBox, overlayRoot)
	const target = element ? ctx.registry.findForCanvasElement(element) : undefined
	const contextEditor =
		target ??
		ctx.registry.all().find(({ editor }) => element && editor.getContainer().contains(element)) ??
		ctx.registry.all()[0]
	const anchor = target ? canvasAnchor(target, screenBox) : uiAnchor(element, screenBox)

	const fullPng = await ctx.screenshots?.captureWindow()
	const regionPng = fullPng
		? await cropPng(fullPng, screenBox, win)
		: target && anchor.kind === 'canvas'
			? await exportShapesPng(target.editor, anchor.shapeIds)
			: undefined

	return {
		lasso,
		screenBox,
		anchor,
		target,
		contextEditor,
		element,
		attachments: {
			fullPng,
			regionPng,
			store: contextEditor ? storeSnapshot(contextEditor.editor, ctx) : undefined,
		},
		capturedAt: new Date(),
	}
}

export function finishCapture(
	ctx: CaptureContext,
	pending: PendingCapture,
	text: string
): FeedbackComment {
	const doc = pending.element?.ownerDocument ?? document
	const win = doc.defaultView ?? window
	return {
		id: createCommentId(pending.capturedAt),
		createdAt: pending.capturedAt.toISOString(),
		text,
		anchor: pending.anchor,
		status: 'open',
		snapshot: {
			lasso: pending.lasso,
			screenBounds: pending.screenBox,
			viewport: {
				width: win.innerWidth,
				height: win.innerHeight,
				devicePixelRatio: win.devicePixelRatio,
			},
			theme: doc.body.classList.contains('theme-dark') ? 'dark' : 'light',
			pluginVersion: ctx.pluginVersion,
			gitCommit: ctx.getGitCommit?.(),
			editor: editorStateFor(pending),
			dom: pending.element ? domInfo(pending.element) : undefined,
			console: ctx.console.entries(),
		},
	}
}

function canvasAnchor({ editor, filePath }: RegisteredEditor, screenBox: BoxModel): FeedbackAnchor {
	const { pageBox, shapeIds } = pickShapesInScreenBox(editor, screenBox)
	return {
		kind: 'canvas',
		filePath,
		pageId: editor.getCurrentPageId(),
		shapeIds,
		pageBounds: pageBox,
	}
}

function uiAnchor(element: Element | undefined, screenBox: BoxModel): FeedbackAnchor {
	return {
		kind: 'ui',
		selector: element ? buildSelector(element) : 'body',
		componentName: element ? reactComponentName(element) : undefined,
		screenBounds: screenBox,
	}
}

function domInfo(element: Element): DomInfo {
	return {
		selector: buildSelector(element),
		componentName: reactComponentName(element),
		path: domPath(element),
		outerHtml: element.outerHTML.slice(0, 4000),
	}
}

/** The editor state at capture time. For UI marks, uses the editor of the view the mark was in. */
function editorStateFor(pending: PendingCapture): EditorState | undefined {
	if (!pending.contextEditor) return undefined
	const { editor, filePath } = pending.contextEditor
	const shapeIds = pending.anchor.kind === 'canvas' ? pending.anchor.shapeIds : []
	const page = editor.getCurrentPage()
	return {
		filePath,
		pageId: page.id,
		pageName: page.name,
		camera: editor.getCamera(),
		currentToolId: editor.getCurrentToolId(),
		selectedShapeIds: editor.getSelectedShapeIds(),
		records: relatedRecords(editor, shapeIds),
	}
}

/** The anchored shapes plus their ancestors, descendants, and any bindings touching them. */
export function relatedRecords(editor: Editor, shapeIds: TLShapeId[]): TLRecord[] {
	const ids = new Set<string>(editor.getShapeAndDescendantIds(shapeIds))
	shapeIds.forEach((id) => editor.getShapeAncestors(id).forEach((ancestor) => ids.add(ancestor.id)))
	const shapes = [...ids].flatMap((id) => editor.getShape(id as TLShapeId) ?? [])
	const bindings = [...ids].flatMap((id) => editor.getBindingsInvolvingShape(id as TLShapeId))
	const uniqueBindings = [...new Map(bindings.map((b) => [b.id, b])).values()]
	return [...shapes, ...uniqueBindings]
}

function storeSnapshot(editor: Editor, ctx: CaptureContext) {
	const snapshot = editor.store.getStoreSnapshot()
	const size = JSON.stringify(snapshot).length
	return size <= (ctx.maxStoreBytes ?? DEFAULT_MAX_STORE_BYTES) ? snapshot : undefined
}
