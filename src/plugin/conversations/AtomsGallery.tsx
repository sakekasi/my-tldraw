import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button, IconButton, OverflowButton } from '../components/atoms/Button'
import { Icon } from '../components/atoms/Icon'
import { InputLayout } from '../components/atoms/InputLayout'
import { TextInput, TextInputProps } from '../components/atoms/TextInput'
import '../components/atoms/text-input.css'
import { RenderedPanel, StatePanel } from './GalleryPanels'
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
					<StatePanel state={props} live={live} label={title} />
					<RenderedPanel>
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
					</RenderedPanel>
				</div>
			</div>
		</GallerySection>
	)
}

function Buttons() {
	const [pressed, setPressed] = React.useState(false)
	const samples = [
		{ label: pressed ? 'Following' : 'Follow', variant: pressed ? 'primary' : 'neutral', pressed },
		{ label: 'Cancel', variant: 'neutral' },
		{ label: 'Send', variant: 'primary' },
		{ label: 'New comment', variant: 'neutral', icon: 'plus' },
		{ label: 'Send', variant: 'primary', disabled: true },
	] as const
	return (
		<GallerySection
			title="Buttons"
			description="Toggle Follow to try the pill button. The examples below show fixed states."
		>
			{samples.map((sample, index) => (
				<div key={index} className="cc-example atom-button-example">
					<div className="cc-example-pair">
						<StatePanel state={sample} live={index === 0} />
						<RenderedPanel
							contentRef={(el) => {
								if (el) el.inert = index !== 0
							}}
						>
							<Button
								variant={sample.variant}
								disabled={'disabled' in sample && sample.disabled}
								aria-pressed={index === 0 ? pressed : undefined}
								onClick={index === 0 ? () => setPressed(!pressed) : undefined}
							>
								{'icon' in sample && <Icon path="M12 4v16M4 12h16" />}
								{sample.label}
							</Button>
						</RenderedPanel>
					</div>
				</div>
			))}
		</GallerySection>
	)
}

const iconPaths = {
	star: 'M12 3l2.8 5.8 6.4.9-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-.9Z',
	close: 'M6 6l12 12M6 18L18 6',
	send: 'M12 20V4m-7 7 7-7 7 7',
}
function IconButtons() {
	const [pressed, setPressed] = React.useState(false)
	const samples = [
		{ icon: 'star', label: 'Favorite', variant: pressed ? 'primary' : 'neutral', pressed },
		{ icon: 'close', label: 'Close', variant: 'neutral' },
		{ icon: 'send', label: 'Send message', variant: 'primary' },
		{ icon: 'send', label: 'Send message', variant: 'primary', disabled: true },
	] as const
	return (
		<GallerySection
			title="Icon buttons"
			description="Toggle the star to try the selected state. The other examples show neutral, primary and disabled buttons."
		>
			{samples.map(({ icon, ...props }, index) => {
				const live = 'pressed' in props
				return (
					<div key={index} className="cc-example atom-button-example">
						<div className="cc-example-pair">
							<StatePanel state={{ icon, ...props }} live={live} />
							<RenderedPanel
								contentRef={(el) => {
									if (el) el.inert = !live
								}}
							>
								<IconButton
									label={props.label}
									variant={props.variant}
									disabled={'disabled' in props && props.disabled}
									aria-pressed={live ? pressed : undefined}
									onClick={live ? () => setPressed((p) => !p) : undefined}
								>
									<Icon path={iconPaths[icon]} />
								</IconButton>
							</RenderedPanel>
						</div>
					</div>
				)
			})}
		</GallerySection>
	)
}
function LayoutExample() {
	const slots = { editor: 'Editor', leading: 'Left actions', trailing: 'Right actions' }
	return (
		<GallerySection title="Input layout">
			<div className="cc-example cc-atom">
				<div className="cc-example-pair">
					<StatePanel state={slots} />
					<RenderedPanel title="Layout only">
						<div className="atom-layout-example">
							<InputLayout
								leading={<span>{slots.leading}</span>}
								trailing={<span>{slots.trailing}</span>}
							>
								<span>{slots.editor}</span>
							</InputLayout>
						</div>
					</RenderedPanel>
				</div>
			</div>
		</GallerySection>
	)
}
export default function AtomsGallery() {
	return (
		<>
			<Buttons />
			<IconButtons />
			<OverflowButtons />
			<LayoutExample />
			{examples.map((example) => (
				<InputExample key={example.title} example={example} />
			))}
		</>
	)
}

function OverflowButtons() {
	const [count, setCount] = React.useState(0)
	return (
		<GallerySection
			title="Overflow buttons"
			description="Click the first pill to switch between the ellipsis and two hidden items."
		>
			{[count, 0, 2, 12, 2].map((hiddenCount, i) => {
				const live = i === 0
				const disabled = i === 4
				return (
					<div key={i} className="cc-example atom-button-example">
						<div className="cc-example-pair">
							<StatePanel live={live} state={{ hiddenCount, disabled }} />
							<RenderedPanel
								contentRef={(el) => {
									if (el) el.inert = !live
								}}
							>
								<OverflowButton
									label={live ? 'Toggle hidden items' : 'More items'}
									hiddenCount={hiddenCount}
									disabled={disabled}
									onClick={live ? () => setCount(count ? 0 : 2) : undefined}
								/>
							</RenderedPanel>
						</div>
					</div>
				)
			})}
		</GallerySection>
	)
}
