import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { TextInput, TextInputProps } from '../components/atoms/TextInput'
import '../components/atoms/text-input.css'
import './gallery.css'

export const title = 'Atoms'
type Example = Omit<TextInputProps, 'onEdit' | 'rightButton'> & {
	title: string
	live?: boolean
	rightButton?: Omit<NonNullable<TextInputProps['rightButton']>, 'onClick'>
}
const submit = { icon: 'arrowUp', label: 'Send' } as const
const examples: Example[] = [
	{
		title: 'Input playground',
		live: true,
		value: '',
		placeholder: 'Add a note…',
		multiline: true,
		rightButton: { icon: 'plus', label: 'Add' },
	},
	{ title: 'Plain input', value: '', placeholder: 'Drawing name' },
	{
		title: 'Left icon',
		type: 'search',
		value: '',
		placeholder: 'Search conversations',
		leftIcon: 'search',
	},
	{ title: 'Right icon', value: 'Pipeline', placeholder: 'Drawing name', rightIcon: 'check' },
	{
		title: 'Both icons',
		type: 'url',
		placeholder: 'Paste a link',
		value: 'https://example.org',
		leftIcon: 'link',
		rightIcon: 'check',
	},
	{
		title: 'Right button',
		value: 'Move it to the left.',
		placeholder: 'Reply…',
		multiline: true,
		rightButton: submit,
	},
	{
		title: 'Left icon and right button',
		value: 'retry arrow',
		placeholder: 'Filter',
		leftIcon: 'search',
		rightButton: { icon: 'close', label: 'Clear' },
	},
	{
		title: 'Disabled button',
		value: '',
		placeholder: 'Reply…',
		multiline: true,
		rightButton: { ...submit, disabled: true },
	},
	{
		title: 'Wrapped text',
		value:
			'Could we move the retry arrow to the left so it avoids the label and stays clear of the other branches?',
		placeholder: 'Reply…',
		multiline: true,
		rightButton: submit,
	},
	{
		title: 'Multiline text',
		value: 'First, validate the request.\nThen queue the job.',
		placeholder: 'Reply…',
		multiline: true,
		rightButton: submit,
	},
	{
		title: 'Read only',
		readOnly: true,
		value: 'Ready for review.',
		placeholder: 'Reply…',
		multiline: true,
		rightButton: { ...submit, disabled: true },
	},
]
function InputExample({ example }: { example: Example }) {
	const { title, live, rightButton, ...initial } = example
	const [value, onEdit] = React.useState(initial.value)
	const [shown, setShown] = React.useState({ leftIcon: true, rightIcon: false, rightButton: true })
	const props = {
		...initial,
		value,
		...(live
			? {
					leftIcon: shown.leftIcon ? ('link' as const) : undefined,
					rightIcon: shown.rightIcon ? ('check' as const) : undefined,
				}
			: {}),
		rightButton: live
			? shown.rightButton && rightButton
				? { ...rightButton, disabled: !value.trim() }
				: undefined
			: rightButton,
	}
	return (
		<GallerySection
			title={title}
			description={
				live
					? 'Toggle the slots to combine them. Add clears the field without saving anything.'
					: undefined
			}
		>
			<div className="cc-example cc-atom">
				{live && (
					<div className="atom-controls">
						{(['leftIcon', 'rightIcon', 'rightButton'] as const).map((key) => (
							<label key={key}>
								<input
									type="checkbox"
									checked={shown[key]}
									onChange={() => setShown({ ...shown, [key]: !shown[key] })}
								/>
								{key}
							</label>
						))}
					</div>
				)}
				<div className="cc-example-pair">
					<div className="cc-example-source">
						<pre tabIndex={0} aria-label={title + ' JSON'}>
							{JSON.stringify(props, null, 2)}
						</pre>
					</div>
					<div className="cc-example-result">
						<div
							style={{ padding: 12 }}
							ref={(el) => {
								if (el) el.inert = !live
							}}
						>
							<TextInput
								{...props}
								onEdit={onEdit}
								rightButton={
									props.rightButton && { ...props.rightButton, onClick: () => onEdit('') }
								}
							/>
						</div>
					</div>
				</div>
			</div>
		</GallerySection>
	)
}
export default function AtomsGallery() {
	return (
		<>
			{examples.map((example) => (
				<InputExample key={example.title} example={example} />
			))}
		</>
	)
}
