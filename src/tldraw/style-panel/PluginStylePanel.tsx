import * as React from 'react'
import {
	DefaultStylePanel,
	StylePanelArrowheadPicker,
	StylePanelArrowKindPicker,
	StylePanelColorPicker,
	StylePanelDashPicker,
	StylePanelFillPicker,
	StylePanelFontPicker,
	StylePanelGeoShapePicker,
	StylePanelLabelAlignPicker,
	StylePanelOpacityPicker,
	StylePanelSizePicker,
	StylePanelSplinePicker,
	StylePanelTextAlignPicker,
	TLUiStylePanelProps,
	useEditor,
	useRelevantStyles,
	useValue,
} from 'tldraw'
import { FEEDBACK_TOOL_ID } from '../../feedback/feedback-tool'
import { ArrangeSections } from '../arrange/ArrangeSection'
import { LabelledSection } from './LabelledSection'

/**
 * tldraw's style panel with a heading over every section, and Figma's align and
 * arrange controls at the bottom.
 *
 * We compose the panel from tldraw's exported pickers rather than rendering
 * `DefaultStylePanelContent`, because each section needs a heading of its own. Every picker
 * renders nothing when its style doesn't apply to the selection, so a section can come out
 * holding just its heading — `LabelledSection` hides those.
 */
function PluginStylePanelContent() {
	return (
		<>
			<LabelledSection label="Color">
				<StylePanelColorPicker />
				<StylePanelOpacityPicker />
			</LabelledSection>
			<LabelledSection label="Style">
				<StylePanelFillPicker />
				<StylePanelDashPicker />
				<StylePanelSizePicker />
			</LabelledSection>
			<LabelledSection label="Text">
				<StylePanelFontPicker />
				<StylePanelTextAlignPicker />
				<StylePanelLabelAlignPicker />
			</LabelledSection>
			<LabelledSection label="Shape">
				<StylePanelGeoShapePicker />
				<StylePanelArrowKindPicker />
				<StylePanelArrowheadPicker />
				<StylePanelSplinePicker />
			</LabelledSection>
			<ArrangeSections />
		</>
	)
}

export function PluginStylePanel(props: TLUiStylePanelProps) {
	const editor = useEditor()
	const relevantStyles = useRelevantStyles()
	const isFeedback = useValue('isFeedbackTool', () => editor.isIn(FEEDBACK_TOOL_ID), [editor])
	// Keep showing the panel as it was before feedback mode, so it can be commented on.
	const lastStyles = React.useRef(relevantStyles)
	if (!isFeedback) lastStyles.current = relevantStyles
	const styles = props.styles !== undefined ? props.styles : lastStyles.current

	return (
		<DefaultStylePanel {...props} styles={styles}>
			<PluginStylePanelContent />
		</DefaultStylePanel>
	)
}
