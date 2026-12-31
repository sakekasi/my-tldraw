import * as React from 'react'
import './button.css'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
	variant?: 'neutral' | 'primary'
}
export function Button({
	variant = 'neutral',
	className = '',
	type = 'button',
	...props
}: ButtonProps) {
	return (
		<button
			{...props}
			type={type}
			className={('atom-button ' + className).trim()}
			data-variant={variant}
		/>
	)
}

type IconButtonProps = Omit<ButtonProps, 'aria-label' | 'children'> & {
	label: string
	children: React.ReactElement
}
export function IconButton({ label, children, ...props }: IconButtonProps) {
	return (
		<Button title={label} {...props} aria-label={label} data-icon-only="true">
			{children}
		</Button>
	)
}
