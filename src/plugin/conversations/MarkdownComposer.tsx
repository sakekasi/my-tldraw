import * as React from 'react'
import { IconButton } from '../components/atoms/Button'
import { Icon } from '../components/atoms/Icon'
import { InputLayout } from '../components/atoms/InputLayout'
import { MarkdownEditor, type MarkdownEditorProps } from './MarkdownEditor'
export function MarkdownComposer({
	header,
	...props
}: Omit<MarkdownEditorProps, 'label'> & { header?: React.ReactNode }) {
	return (
		<InputLayout
			className="draft-composer"
			trailing={
				<IconButton
					variant="primary"
					label="Send message"
					disabled={(!props.allowEmpty && !props.value.trim()) || !props.onSend}
					onClick={() => props.onSend?.(props.value)}
				>
					<Icon path="M12 20V4m-7 7 7-7 7 7" />
				</IconButton>
			}
		>
			{header}
			<MarkdownEditor {...props} />
		</InputLayout>
	)
}
