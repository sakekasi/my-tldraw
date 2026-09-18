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
} from 'tldraw'
import { ArrangeSections } from '../arrange/ArrangeSection'
import { LabelledSection } from './LabelledSection'

/**
 * tldraw's style panel with a small-caps heading over every section, and Figma's align and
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
	return (
		<DefaultStylePanel {...props}>
			<PluginStylePanelContent />
		</DefaultStylePanel>
	)
}
