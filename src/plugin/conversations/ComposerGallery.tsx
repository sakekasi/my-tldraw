import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import { RenderedPanel, StatePanel } from './GalleryPanels'
import { MarkdownComposer } from './MarkdownComposer'
import { MarkdownMessage } from './MarkdownMessage'
import './composer-gallery.css'

export const title = 'Markdown composer'
const initial =
	'Keep the **first retry** at `30s` and *double* the delay.\nSee the [retry guide](https://example.com) for details.'
const examples = [
	['Empty reply', ''],
	['Heading followed by text', '# world\nhello'],
	['Inline formatting', 'Try **bold**, *italic*, ~~removed~~ and `inline code`.'],
	['Links', 'Read the [design notes](https://example.com/notes) before merging.'],
	[
		'Heading and paragraphs',
		'## Retry policy\n\nRetry only transient failures.\n\nSend invalid jobs to the error log.',
	],
	['Blockquote', '> Why cap the delay?\n\nKeep the queue moving.'],
	[
		'Nested list',
		'1. Validate the input\n2. Start the worker\n   - Record failures\n   - Retry later',
	],
	['Task list', '- [x] Draw the queue\n- [ ] Label the retry arrow'],
	['Code block', '```ts\nconst delay = Math.min(30 * 2 ** attempt, 300)\n```'],
	['Table', '| Attempt | Delay |\n| --- | ---: |\n| First | 30 s |\n| Second | 60 s |'],
	['Incomplete Markdown', 'Still working on **this sentence'],
	['Complete conversation', 'Yes. Keep the **five-minute cap** and log each `attempt`.'],
]
function Comparison({
	reference,
	body,
	messages = [],
	onChange,
	onSend,
}: {
	body: string
	reference?: string
	messages?: string[]
	onChange?: (value: string) => void
	onSend?: (value: string) => void
}) {
	const live = !!onChange
	return (
		<div className="cc-example composer-example">
			<div className="cc-example-pair">
				<StatePanel live={live} state={{ body, ...(messages.length ? { messages } : {}) }} />
				<div
					className="composer-stack"
					ref={(el) => {
						if (el) el.inert = !live
					}}
				>
					<RenderedPanel title={messages.length ? 'Conversation' : 'Sent message'}>
						{messages.map((text, i) => (
							<MarkdownMessage key={i} body={text} self={live || i % 2 === 1} />
						))}
						{body && <MarkdownMessage body={body} />}
						{!body && !messages.length && <span>Start typing below to preview your message.</span>}
					</RenderedPanel>
					<RenderedPanel title="Live Preview editor">
						<MarkdownComposer value={body} onChange={onChange} onSend={onSend} />
					</RenderedPanel>
				</div>
				{reference && (
					<RenderedPanel className="composer-reference" title="Codex reference">
						<a href={'/markdown/' + reference + '.png'} target="_blank" rel="noreferrer">
							<img src={'/markdown/' + reference + '.png'} alt="Original Codex formatting" />
						</a>
					</RenderedPanel>
				)}
			</div>
		</div>
	)
}
function TypographyPreview() {
	const [body, setBody] = React.useState('# world\nhello')
	const [shared, setShared] = React.useState(true)
	const [snippet, setSnippet] = React.useState(true)
	const [theme, setTheme] = React.useState(false)
	return (
		<GallerySection
			title="Shared typography"
			description="Edit the draft below. Turn off shared typography to see how a red serif heading snippet affects the sent message."
		>
			<div className="type-controls">
				<label>
					<input type="checkbox" checked={shared} onChange={() => setShared(!shared)} /> Shared
					typography
				</label>
				<label>
					<input type="checkbox" checked={snippet} onChange={() => setSnippet(!snippet)} /> Simulate
					snippet
				</label>
				<label>
					<input type="checkbox" checked={theme} onChange={() => setTheme(!theme)} /> Serif theme
				</label>
			</div>
			<div
				className="type-demo"
				data-shared={shared}
				data-snippet={snippet}
				data-theme-serif={theme}
			>
				<Comparison body={body} onChange={setBody} />
			</div>
		</GallerySection>
	)
}
function Playground() {
	const [body, setBody] = React.useState(initial)
	const [messages, setMessages] = React.useState<string[]>([])
	const [version, setVersion] = React.useState(0)
	return (
		<GallerySection
			title="Interactive comparison"
			description="Click inside formatted text to reveal its Markdown. Enter adds a line. ⌘/Ctrl + Enter sends locally in this example."
		>
			<Button
				onClick={() => {
					setBody(initial)
					setMessages([])
					setVersion((v) => v + 1)
				}}
			>
				Reset example
			</Button>
			<Comparison
				key={version}
				body={body}
				messages={messages}
				onChange={setBody}
				onSend={(text) => {
					setMessages((m) => [...m, text])
					setBody('')
					setVersion((v) => v + 1)
				}}
			/>
		</GallerySection>
	)
}
export default function ComposerGallery() {
	return (
		<>
			<TypographyPreview />
			<Playground />
			{examples.map(([label, body]) => (
				<GallerySection key={label} title={label}>
					<Comparison
						body={body}
						reference={
							label === 'Code block' ? 'code' : label === 'Inline formatting' ? 'inline' : undefined
						}
						messages={label === 'Complete conversation' ? ['Should we keep the delay cap?'] : []}
					/>
				</GallerySection>
			))}
		</>
	)
}
