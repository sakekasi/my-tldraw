import * as React from 'react'
import { StylePanelSection } from 'tldraw'

/**
 * A style panel section under a small-caps heading.
 *
 * The heading is a *sibling* of the section, not a child, so that tldraw's own layout rules
 * still work: it hides `:empty` sections and draws a divider under all but the last non-empty
 * one, and a heading inside the section would make every section look non-empty. Whether a
 * section has any content isn't knowable here — each of tldraw's pickers decides for itself
 * whether the selection has that style — so `arrange.css` hides a heading whose section turns
 * out to be empty.
 */
export function LabelledSection({
	label,
	children,
}: {
	label: string
	children: React.ReactNode
}) {
	return (
		<>
			<h3 className="tlui-style-panel__subheading ptl-style-heading">{label}</h3>
			<StylePanelSection>{children}</StylePanelSection>
		</>
	)
}
