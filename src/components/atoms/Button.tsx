import * as React from 'react'
import './button.css'

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
	variant?: 'neutral' | 'primary'
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
	{ variant = 'neutral', className = '', type = 'button', ...props },
	ref
) {
	return (
		<button
			ref={ref}
			{...props}
			type={type}
			className={('atom-button ' + className).trim()}
			data-variant={variant}
		/>
	)
})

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

type OverflowButtonProps = Omit<ButtonProps, 'variant' | 'aria-label' | 'children'> & {
	label: string
	hiddenCount?: number
}
export const OverflowButton = React.forwardRef<HTMLButtonElement, OverflowButtonProps>(
	function OverflowButton({ label, hiddenCount = 0, className = '', ...props }, ref) {
		return (
			<Button
				ref={ref}
				title={label}
				{...props}
				className={'atom-overflow-button ' + className}
				aria-label={label}
			>
				{hiddenCount > 0 ? '+' + hiddenCount : '…'}
			</Button>
		)
	}
)
