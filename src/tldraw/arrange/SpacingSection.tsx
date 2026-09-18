import * as React from 'react'
import { useEffect, useState } from 'react'
import { useEditor, useValue } from 'tldraw'
import { LabelledSection } from '../style-panel/LabelledSection'
import { getSelectionSpacing, setSelectionSpacing } from './arrange'
import { SpacingAxis, SpacingValue } from './spacing'

/** Figma's spacing glyphs: two bars with a shape between them, across or down. */
const ICONS: Record<SpacingAxis, React.ReactNode> = {
	horizontal: (
		<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.25">
			<path d="M2.5 2.5v11M13.5 2.5v11" strokeLinecap="round" />
			<rect x="6.5" y="4.5" width="3" height="7" rx="0.75" />
		</svg>
	),
	vertical: (
		<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.25">
			<path d="M2.5 2.5h11M2.5 13.5h11" strokeLinecap="round" />
			<rect x="4.5" y="6.5" width="7" height="3" rx="0.75" />
		</svg>
	),
}

const LABELS: Record<SpacingAxis, string> = {
	horizontal: 'Horizontal spacing',
	vertical: 'Vertical spacing',
}

function display(value: SpacingValue) {
	if (typeof value === 'number') return String(value)
	return ''
}

function SpacingField({ axis, value }: { axis: SpacingAxis; value: SpacingValue }) {
	const editor = useEditor()
	const [draft, setDraft] = useState(display(value))

	// Follow the canvas whenever the shapes move underneath us.
	useEffect(() => setDraft(display(value)), [value])

	const commit = (gap: number) => {
		if (!Number.isFinite(gap)) {
			setDraft(display(value))
			return
		}
		setSelectionSpacing(editor, axis, gap)
	}

	const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
		// Keep digits and arrows from reaching tldraw's shortcuts.
		e.stopPropagation()

		if (e.key === 'Enter') {
			e.currentTarget.blur()
			return
		}
		if (e.key === 'Escape') {
			setDraft(display(value))
			e.currentTarget.blur()
			return
		}
		if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return

		e.preventDefault()
		const step = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1)
		const base = typeof value === 'number' ? value : 0
		commit(Math.max(0, base + step))
	}

	const onBlur = () => {
		if (draft.trim() === '' || draft === display(value)) {
			setDraft(display(value))
			return
		}
		commit(Number(draft))
	}

	return (
		<label className="ptl-spacing__field" title={LABELS[axis]}>
			<span className="ptl-spacing__icon">{ICONS[axis]}</span>
			<input
				className="ptl-spacing__input"
				inputMode="numeric"
				aria-label={LABELS[axis]}
				placeholder={value === 'mixed' ? 'Mixed' : ''}
				value={draft}
				onChange={(e) => setDraft(e.currentTarget.value)}
				onKeyDown={onKeyDown}
				onKeyUp={(e) => e.stopPropagation()}
				onBlur={onBlur}
				onFocus={(e) => e.currentTarget.select()}
			/>
		</label>
	)
}

/**
 * Figma's spacing fields: the gap between the selected shapes across and down. Uneven gaps
 * read as "Mixed", and typing a value evens them out.
 */
export function SpacingSection() {
	const editor = useEditor()
	const spacing = useValue('selection spacing', () => getSelectionSpacing(editor), [editor])

	if (spacing.horizontal === null && spacing.vertical === null) return null

	return (
		<LabelledSection label="Spacing">
			<div className="ptl-spacing__row">
				{spacing.horizontal !== null && <SpacingField axis="horizontal" value={spacing.horizontal} />}
				{spacing.vertical !== null && <SpacingField axis="vertical" value={spacing.vertical} />}
			</div>
		</LabelledSection>
	)
}
