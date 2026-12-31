import * as React from 'react'
import { IconButton } from '../components/atoms/Button'
import { Icon } from '../components/atoms/Icon'
import { InputLayout } from '../components/atoms/InputLayout'
import { MarkdownEditor } from './MarkdownEditor'
import './annotation-editor.css'

type Props = {
	autoFocus?: boolean
	value: string
	onChange?: (value: string) => void
	onConfirm?: (value: string) => void
	onCancel?: () => void
}
export function AnnotationEditor({ value, onChange, onConfirm, onCancel, autoFocus }: Props) {
	return (
		<div
			className="annotation-editor"
			onKeyDown={(e) => {
				if (e.key === 'Escape' && !e.nativeEvent.isComposing && onCancel) {
					e.stopPropagation()
					onCancel()
				}
			}}
		>
			<InputLayout
				layout="inline"
				className="draft-composer"
				trailing={
					<IconButton
						variant="primary"
						label="Add annotation"
						disabled={!onConfirm}
						onClick={() => onConfirm?.(value)}
					>
						<Icon path={value.trim() ? 'M12 20V4m-7 7 7-7 7 7' : 'M5 12l5 5L19 6'} />
					</IconButton>
				}
			>
				<MarkdownEditor
					label="Annotation comment"
					autoFocus={autoFocus}
					placeholder="Add an optional comment…"
					value={value}
					onChange={onChange}
					onSend={onConfirm}
					allowEmpty
					sendOnEnter
				/>
			</InputLayout>
		</div>
	)
}
