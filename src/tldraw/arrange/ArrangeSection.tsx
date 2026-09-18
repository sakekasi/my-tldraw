import * as React from 'react'
import { TldrawUiMenuActionItem, TldrawUiMenuContextProvider, TldrawUiToolbar, useEditor, useValue } from 'tldraw'
import { LabelledSection } from '../style-panel/LabelledSection'
import { PLUGIN_ACTION_TIDY_UP } from './arrange'
import { SpacingSection } from './SpacingSection'

/** Align across, then align down — the two rows of Figma's alignment cluster. */
const ALIGN_ROWS = [
	['align-left', 'align-center-horizontal', 'align-right'],
	['align-top', 'align-center-vertical', 'align-bottom'],
] as const

/**
 * The Align and Arrange sections of the style panel: Figma's alignment cluster, tldraw's two
 * distribute buttons, and tidy up.
 *
 * Only rendered when there's more than one shape to arrange — with a single selection the
 * panel looks exactly as tldraw ships it.
 */
export function ArrangeSections() {
	const editor = useEditor()
	const canArrange = useValue(
		'can arrange shapes',
		() => !editor.getIsReadonly() && editor.getSelectedShapeIds().length > 1,
		[editor]
	)

	if (!canArrange) return null

	return (
		<TldrawUiMenuContextProvider type="small-icons" sourceId="style-panel">
			<LabelledSection label="Align">
				{ALIGN_ROWS.map((row) => (
					<TldrawUiToolbar key={row[0]} className="ptl-arrange__row" label="Align">
						{row.map((actionId) => (
							<TldrawUiMenuActionItem key={actionId} actionId={actionId} />
						))}
					</TldrawUiToolbar>
				))}
			</LabelledSection>
			<LabelledSection label="Arrange">
				<TldrawUiToolbar className="ptl-arrange__row" label="Arrange">
					<TldrawUiMenuActionItem actionId="distribute-horizontal" />
					<TldrawUiMenuActionItem actionId="distribute-vertical" />
					<TldrawUiMenuActionItem actionId={PLUGIN_ACTION_TIDY_UP} />
				</TldrawUiToolbar>
			</LabelledSection>
			<SpacingSection />
		</TldrawUiMenuContextProvider>
	)
}
