import * as React from 'react'
import { IconButton } from './Button'
import { Icon } from './Icon'
import { InputLayout } from './InputLayout'

const icons = {
	search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
	arrowUp: 'M12 20V4m-7 7 7-7 7 7',
	check: 'M4 12l5 5L20 6',
	close: 'M5 5l14 14M19 5 5 19',
	link: 'M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2',
	plus: 'M12 5v14M5 12h14',
}
type Glyph = keyof typeof icons
export type TextInputProps = {
	value: string
	placeholder: string
	label?: string
	onEdit: (value: string) => void
	type?: 'text' | 'search' | 'url' | 'email'
	multiline?: boolean
	readOnly?: boolean
	autoFocus?: boolean
	leftIcon?: Glyph
	rightIcon?: Glyph
	rightButton?: { label: string; icon: Glyph; disabled?: boolean; onClick: () => void }
	onKeyDown?: React.KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>
}
export function TextInput({
	value,
	placeholder,
	label,
	onEdit,
	type = 'text',
	multiline,
	readOnly,
	autoFocus,
	leftIcon,
	rightIcon,
	rightButton,
	onKeyDown,
}: TextInputProps) {
	const layout = React.useRef<HTMLDivElement>(null)
	const field = React.useRef<HTMLTextAreaElement>(null)
	React.useLayoutEffect(() => {
		const el = field.current
		if (!el) return
		const container = layout.current!
		function measure() {
			if (!el || !container.clientWidth) return
			// Always measure the compact width first so toggling the button row cannot cause oscillation.
			container.classList.remove('atom-expanded')
			el.style.removeProperty('height')
			const style = getComputedStyle(el)
			const single =
				parseFloat(style.lineHeight) +
				parseFloat(style.paddingTop) +
				parseFloat(style.paddingBottom)
			if (el.scrollHeight > single + 2) container.classList.add('atom-expanded')
			el.style.height = el.scrollHeight + 'px'
		}
		measure()
		let width = container.clientWidth
		const observer = new ResizeObserver(() => {
			if (width !== container.clientWidth) {
				width = container.clientWidth
				measure()
			}
		})
		observer.observe(container)
		return () => observer.disconnect()
	}, [value, multiline, leftIcon, rightIcon, !!rightButton])
	const props = {
		value,
		placeholder,
		'aria-label': label ?? placeholder,
		readOnly,
		autoFocus,
		onKeyDown,
		onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
			onEdit(e.target.value),
	}
	return (
		<InputLayout
			ref={layout}
			layout="inline"
			trailing={
				rightButton && (
					<IconButton
						variant="primary"
						label={rightButton.label}
						disabled={rightButton.disabled}
						onClick={rightButton.onClick}
					>
						<Icon path={icons[rightButton.icon]} />
					</IconButton>
				)
			}
		>
			<div className="atom-field">
				{leftIcon && <Icon path={icons[leftIcon]} />}
				{multiline ? (
					<textarea rows={1} ref={field} {...props} />
				) : (
					<input type={type} {...props} />
				)}
				{rightIcon && <Icon path={icons[rightIcon]} />}
			</div>
		</InputLayout>
	)
}
