import * as React from 'react'
import {
	ArrowDownToolbarItem,
	ArrowLeftToolbarItem,
	ArrowRightToolbarItem,
	ArrowToolbarItem,
	ArrowUpToolbarItem,
	AssetToolbarItem,
	CheckBoxToolbarItem,
	CloudToolbarItem,
	DefaultToolbar,
	DiamondToolbarItem,
	DrawToolbarItem,
	Editor,
	EllipseToolbarItem,
	EraserToolbarItem,
	FrameToolbarItem,
	HandToolbarItem,
	HeartToolbarItem,
	HexagonToolbarItem,
	HighlightToolbarItem,
	LaserToolbarItem,
	LineToolbarItem,
	NoteToolbarItem,
	OvalToolbarItem,
	RectangleToolbarItem,
	RhombusToolbarItem,
	SelectToolbarItem,
	StarToolbarItem,
	StateNode,
	TextToolbarItem,
	TLStateNodeConstructor,
	TLUiOverrides,
	ToolbarItem,
	TriangleToolbarItem,
	XBoxToolbarItem,
} from 'tldraw'

export const FEEDBACK_TOOL_ID = 'feedback'
export const FEEDBACK_ICON = 'feedback-comment'

/**
 * Whether feedback mode is on. Shared by the overlay (which spans the whole window) and the
 * toolbar tool in every open canvas, so turning it off anywhere turns it off everywhere.
 */
export class FeedbackMode {
	#active = false
	#listeners = new Set<() => void>()

	get active() {
		return this.#active
	}

	set(active: boolean) {
		if (active === this.#active) return
		this.#active = active
		this.#listeners.forEach((listener) => listener())
	}

	subscribe(listener: () => void) {
		this.#listeners.add(listener)
		return () => {
			this.#listeners.delete(listener)
		}
	}
}

/**
 * A toolbar tool that switches feedback mode on. While on, the overlay takes all pointer input, so
 * the tool itself never sees events; when the overlay exits, the editor goes back to select.
 */
export function createFeedbackTool(mode: FeedbackMode): TLStateNodeConstructor {
	return class FeedbackTool extends StateNode {
		static override id = FEEDBACK_TOOL_ID
		#unsubscribe?: () => void

		override onEnter() {
			mode.set(true)
			this.#unsubscribe = mode.subscribe(() => {
				if (mode.active) return
				this.editor.setCurrentTool('select')
			})
		}

		override onExit() {
			this.#unsubscribe?.()
			this.#unsubscribe = undefined
		}
	}
}

export const feedbackToolOverrides: TLUiOverrides = {
	tools(editor: Editor, tools) {
		tools[FEEDBACK_TOOL_ID] = {
			id: FEEDBACK_TOOL_ID,
			label: 'Feedback for Claude' as 'tool.select',
			icon: FEEDBACK_ICON,
			kbd: 'shift+/',
			onSelect() {
				editor.setCurrentTool(FEEDBACK_TOOL_ID)
			},
		}
		return tools
	},
}

/** tldraw's default toolbar contents, plus the feedback tool right after select and hand. */
export function FeedbackToolbarContent() {
	return (
		<>
			<SelectToolbarItem />
			<HandToolbarItem />
			<ToolbarItem tool={FEEDBACK_TOOL_ID} />
			<DrawToolbarItem />
			<EraserToolbarItem />
			<ArrowToolbarItem />
			<TextToolbarItem />
			<NoteToolbarItem />
			<AssetToolbarItem />
			<RectangleToolbarItem />
			<EllipseToolbarItem />
			<TriangleToolbarItem />
			<DiamondToolbarItem />
			<HexagonToolbarItem />
			<OvalToolbarItem />
			<RhombusToolbarItem />
			<StarToolbarItem />
			<CloudToolbarItem />
			<HeartToolbarItem />
			<XBoxToolbarItem />
			<CheckBoxToolbarItem />
			<ArrowLeftToolbarItem />
			<ArrowUpToolbarItem />
			<ArrowDownToolbarItem />
			<ArrowRightToolbarItem />
			<LineToolbarItem />
			<HighlightToolbarItem />
			<LaserToolbarItem />
			<FrameToolbarItem />
		</>
	)
}

export function FeedbackToolbar() {
	return (
		<DefaultToolbar>
			<FeedbackToolbarContent />
		</DefaultToolbar>
	)
}
