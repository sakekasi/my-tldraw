import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import { InputLayout } from '../components/atoms/InputLayout'
import { RenderedPanel, StatePanel } from './GalleryPanels'
import { CodeBlock, MarkdownBody, MarkdownMessage } from './MarkdownMessage'
import './gallery.css'
import './markdown-gallery.css'

export const title = 'Markdown messages'
const example =
	'**Retry policy**\n\nWait 30 seconds after the first failure. Double the delay up to a **five-minute cap**.\n\n```ts\nfunction retryDelay(attempt: number) {\n  return Math.min(30 * 2 ** attempt, 300)\n}\n```\n\n- [x] Update the worker\n- [ ] Label the retry arrow'
function Pair({
	state,
	children,
	reference,
	live = false,
}: {
	state: object
	children: React.ReactNode
	reference?: string
	live?: boolean
}) {
	return (
		<div className="cc-example md-pair">
			<div className="cc-example-pair">
				<StatePanel state={state} live={live} />
				<RenderedPanel title="Rendered">
					<div
						className="md-output"
						ref={(el) => {
							if (el) el.inert = !live
						}}
					>
						{children}
					</div>
				</RenderedPanel>
				{reference && (
					<RenderedPanel title="Codex reference">
						<img alt="Codex message formatting" src={'/markdown/' + reference + '.png'} />
					</RenderedPanel>
				)}
			</div>
		</div>
	)
}
function Playground() {
	const [body, setBody] = React.useState(example)
	const [self, setSelf] = React.useState(false)
	return (
		<GallerySection
			title="Interactive message"
			description="Edit the source to preview the sent message. Try copying the whole message or just the code."
		>
			<div className="md-controls">
				<label>
					<input type="checkbox" checked={self} onChange={(e) => setSelf(e.target.checked)} /> My
					message
				</label>
				<Button
					onClick={() => {
						setBody(example)
						setSelf(false)
					}}
				>
					Reset example
				</Button>
			</div>
			<InputLayout className="md-source-layout">
				<textarea
					className="md-source"
					aria-label="Markdown source"
					spellCheck={false}
					value={body}
					onChange={(e) => setBody(e.target.value)}
				/>
			</InputLayout>
			<Pair state={{ body, self }} live>
				<MarkdownMessage body={body} self={self} />
			</Pair>
		</GallerySection>
	)
}
const samples = [
	[
		'Inline formatting',
		'**Keep** the *first* attempt. ~~Remove the delay.~~ See the [retry guide](https://example.com).',
	],
	[
		'Inline code',
		'Pushed the renames to [PR #19](https://github.com/sakekasi/my-tldraw/pull/19).\n\n- `Local` → `SaveLocalDrafts`\n- `Save` → `SaveConversation`\n- `Submit` → `SendMessage`',
		'inline',
	],
	[
		'Headings and quotes',
		'## Queue design\n\n### Backpressure\n\n> What happens when the queue fills up?\n\nPause the producer until capacity returns.',
	],
	[
		'Nested lists',
		'1. Validate the request\n2. Queue the job\n   - Retry transient errors\n   - Log invalid requests',
	],
	['Task list', '- [x] Connect the worker\n- [ ] Verify the retry path'],
	[
		'Status summary',
		'**Step 1 — Core commenting is functionally complete.**\n\n- ✅ Native canvas pins and camera tracking\n- ✅ Conversation popovers and sidebar\n- ✅ Replies, drafts, search, resolution and reopening\n- ✅ Open-tabs-only drawing picker\n- ✅ Persistence and recovery\n- ✅ Workspace MVU and thin dispatcher\n- ✅ Consistent conversation titles',
		'checks',
	],
	[
		'Table',
		'| Attempt | Delay | Action |\n| :--- | ---: | :--- |\n| 1 | 30 s | Retry |\n| 2 | 60 s | Retry |\n| 3 | — | Inspect |',
	],
]
const blocks = [
	{
		language: 'python',
		code: 'def retry(attempt):\n    # Cap the wait at five minutes\n    return min(30 * 2**attempt, 300)',
	},
	{
		language: 'sql',
		code: "SELECT id, attempts, next_retry_at FROM queue WHERE status = 'pending' ORDER BY next_retry_at;",
	},
	{
		language: '',
		code: 'Document\n├── Paragraph\n│   ├── Text("I agree with ")\n│   ├── AnnotationRef(id="a1")\n│   ├── Text(" but not ")\n│   ├── AnnotationRef(id="a2")\n│   └── Text(".")\n└── ImageAttachment(id="img1")',
	},
	{ language: 'queue-spec', code: 'worker -> retry -> queue' },
]
export default function MarkdownGallery() {
	const question = {
		body: 'Can we **cap retries** at five minutes?\nKeep the first delay at `30s`.',
		self: true,
	}
	const reply = { body: example, self: false }
	return (
		<>
			<Playground />
			<GallerySection title="Markdown elements">
				{samples.map(([name, body, ref]) => (
					<React.Fragment key={name}>
						<h3>{name}</h3>
						<Pair state={{ body }} reference={ref}>
							<MarkdownBody body={body} />
						</Pair>
					</React.Fragment>
				))}
			</GallerySection>
			<GallerySection title="Code blocks">
				{blocks.map((block) => (
					<Pair key={block.language} state={block} reference={block.language ? undefined : 'code'}>
						<CodeBlock {...block} />
					</Pair>
				))}
			</GallerySection>
			<GallerySection title="Complete conversation">
				<Pair state={{ messages: [question, reply] }}>
					<MarkdownMessage {...question} />
					<MarkdownMessage {...reply} />
				</Pair>
			</GallerySection>
		</>
	)
}
