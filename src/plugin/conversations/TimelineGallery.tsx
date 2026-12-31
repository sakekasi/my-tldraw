import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import '../../styles/conversations.css'
import './gallery.css'
import { RenderedPanel, StatePanel } from './GalleryPanels'
import './timeline-gallery.css'

export const title = 'Conversation timeline'
const thread = [
	'Where should the retry loop go?',
	'Start at the worker, then draw the return path back to the queue.',
	'Should every failure go back on the queue?',
	'Only transient failures. Send invalid requests straight to the error log.',
	'I moved the validation step before the queue.',
	'That reads better. Can we also show the delay on the return path?',
	'How about 30 seconds for the first retry?',
	'Yes. Double the delay after each attempt, up to five minutes. Add the initial delay to the arrow label and put the backoff rule in a note beside the queue.',
	'What happens after the third attempt?',
	'Move the job to a separate queue so someone can inspect the failure.',
	'I added that below the worker. Does the arrow cross the success path?',
	'It does. Try routing the arrow around the right edge of the worker.',
	'Done. I also made the retry path dashed.',
	'Looks good. Let’s add a short label so it works in grayscale too.',
]
function time(i: number) {
	return '10:' + String(12 + i * 2).padStart(2, '0')
}

export function Timeline({
	messages,
	current,
	peek,
	setPeek,
	jump,
}: {
	messages: string[]
	current: number
	peek?: number
	setPeek?: (value: number | undefined) => void
	jump?: (index: number) => void
}) {
	return (
		<nav aria-label="Message timeline" onMouseLeave={() => setPeek?.(undefined)}>
			{messages.map((body, i) => (
				<button
					key={i}
					disabled={!jump}
					aria-label={'Message ' + (i + 1) + ': ' + body}
					aria-current={i === current ? 'location' : undefined}
					data-distance={peek === undefined ? undefined : Math.abs(peek - i)}
					onMouseEnter={() => setPeek?.(i)}
					onFocus={() => setPeek?.(i)}
					onBlur={() => setPeek?.(undefined)}
					onClick={() => jump?.(i)}
					onKeyDown={(e) => {
						if (e.key === 'Escape') setPeek?.(undefined)
						const next = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : undefined
						if (next !== undefined) {
							e.preventDefault()
							;(e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus()
						}
					}}
				/>
			))}
		</nav>
	)
}
export function TimelineTooltip({
	prompt,
	reply,
	top,
}: {
	prompt: string
	reply?: string
	top?: string
}) {
	return (
		<div className="timeline-preview" role="tooltip" style={{ top }}>
			<strong>{prompt}</strong>
			{reply && <span>{reply}</span>}
		</div>
	)
}

const rails = [
	{ label: 'Reading position', count: 14, current: 6, focus: null },
	{ label: 'First tick', count: 4, current: 3, focus: 1 },
	{ label: 'Middle tick', count: 14, current: 12, focus: 7 },
	{ label: 'Last tick', count: 14, current: 14, focus: 14 },
	{ label: 'Long thread', count: 32, current: 28, focus: 25 },
	{ label: 'Single message', count: 1, current: 1, focus: null },
]
const cards = [
	{ label: 'Prompt only', prompt: thread[0] },
	{ label: 'Short reply', prompt: thread[0], reply: thread[1] },
	{
		label: 'Long prompt',
		prompt: 'Should the worker retry every failed request or only the ones that time out?',
		reply: thread[3],
	},
	{
		label: 'Three-line limit',
		prompt: thread[6],
		reply: thread[7] + ' We can review the timing after the next deployment.',
	},
	{ label: 'Narrow width', width: 210, prompt: thread[10], reply: thread[11] },
]
const references = {
	rest: 'Reading position',
	focus: 'Hover',
	reply: 'Three-line reply',
	multiline: 'Multiple paragraphs',
}
function Sample({
	reference,
	label,
	state,
	children,
}: {
	reference: keyof typeof references
	label: string
	state: object
	children: React.ReactNode
}) {
	return (
		<div className="cc-example timeline-sample">
			<h3>{label}</h3>
			<div className="cc-example-pair">
				<StatePanel state={state} />
				<RenderedPanel className="timeline-stage">{children}</RenderedPanel>
				<RenderedPanel className="timeline-reference" title={'Codex · ' + references[reference]}>
					<a href={'/timeline/' + reference + '.png'} target="_blank" rel="noreferrer">
						<img
							width={reference === 'rest' || reference === 'focus' ? 45 : 324}
							src={'/timeline/' + reference + '.png'}
							alt={'Original Codex screenshot crop · ' + references[reference]}
						/>
					</a>
				</RenderedPanel>
			</div>
		</div>
	)
}

function Example({
	label,
	count = thread.length,
	start,
	preview,
}: {
	label: string
	count?: number
	start?: number
	preview?: number
}) {
	const live = start === undefined
	const messages = thread.slice(0, count)
	const [current, setCurrent] = React.useState(start ?? 0)
	const [peek, setPeek] = React.useState(preview)
	const log = React.useRef<HTMLDivElement>(null)
	const target = React.useRef<{ index: number; top: number } | null>(null)
	function jump(index: number) {
		const el = log.current!
		const row = el.children[index]
		const top = Math.max(
			0,
			Math.min(
				el.scrollHeight - el.clientHeight,
				el.scrollTop +
					row.getBoundingClientRect().top -
					el.getBoundingClientRect().top -
					(el.clientHeight - row.clientHeight) / 2
			)
		)
		target.current = { index, top }
		el.scrollTop = top
		setCurrent(index)
		setPeek(undefined)
	}
	function read() {
		const el = log.current!
		if (target.current && Math.abs(el.scrollTop - target.current.top) < 1) return
		target.current = null
		if (el.scrollTop <= 1) return setCurrent(0)
		if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) return setCurrent(count - 1)
		const middle = el.getBoundingClientRect().top + el.clientHeight / 2
		const index = Array.from(el.children).findIndex(
			(row) => row.getBoundingClientRect().bottom >= middle
		)
		setCurrent(index < 0 ? count - 1 : index)
	}
	React.useLayoutEffect(() => {
		jump(start ?? 0)
		setPeek(preview)
		if (!live) return
		const observer = new ResizeObserver(read)
		observer.observe(log.current!)
		return () => observer.disconnect()
	}, [start, preview, live])
	const model = {
		currentMessage: current + 1,
		previewMessage: peek === undefined ? null : peek + 1,
		messages: messages.map((body, i) => ({ id: i + 1, time: time(i), body })),
	}
	return (
		<GallerySection
			title={label}
			description={
				live
					? 'Hover or focus a tick to preview a message. Click or press Enter to jump. Scroll the conversation to move the highlighted tick.'
					: undefined
			}
		>
			<div className="cc-example">
				<div className="cc-example-pair">
					<StatePanel state={model} live={live} />
					<RenderedPanel>
						<fieldset className="timeline-demo" disabled={!live}>
							<header>
								Retry flow{' '}
								<span>
									{current + 1} / {count}
								</span>
							</header>
							<div className="timeline-stage">
								<Timeline
									messages={messages}
									current={current}
									peek={peek}
									setPeek={setPeek}
									jump={jump}
								/>
								{peek !== undefined && (
									<TimelineTooltip
										prompt={messages[peek - (peek % 2)]}
										reply={messages[peek - (peek % 2) + 1]}
										top={'calc(50% + ' + (peek - (count - 1) / 2) + ' * var(--tick-step))'}
									/>
								)}
								<div
									className="cc-history"
									ref={log}
									onScroll={live ? read : undefined}
									tabIndex={live ? 0 : -1}
									aria-label="Conversation"
								>
									{messages.map((body, i) => (
										<article key={i} className={'cc-message' + (i % 2 === 0 ? ' cc-self' : '')}>
											<div className="cc-body">{body}</div>
											<time className="cc-meta">{time(i)}</time>
										</article>
									))}
								</div>
							</div>
						</fieldset>
					</RenderedPanel>
				</div>
			</div>
		</GallerySection>
	)
}
export default function TimelineGallery() {
	return (
		<>
			<Example label="Interactive timeline" />

			<GallerySection
				title="Timeline only"
				description="Tick positions start at 1. Focus expands the selected tick and its neighbors."
			>
				{rails.map(({ label, ...state }) => (
					<Sample
						reference={state.focus === null ? 'rest' : 'focus'}
						key={label}
						label={label}
						state={state}
					>
						<Timeline
							messages={Array.from({ length: state.count }, (_, i) => String(i + 1))}
							current={state.current - 1}
							peek={state.focus === null ? undefined : state.focus - 1}
						/>
					</Sample>
				))}
			</GallerySection>
			<GallerySection title="Tooltip only">
				{cards.map(({ label, ...state }) => (
					<Sample
						reference={state.width || !state.reply ? 'multiline' : 'reply'}
						key={label}
						label={label}
						state={state}
					>
						<div style={{ width: state.width ?? 320, maxWidth: '100%' }}>
							<TimelineTooltip {...state} />
						</div>
					</Sample>
				))}
			</GallerySection>
			<Example label="Short conversation" count={4} start={0} />
			<Example label="Preview while reading" start={7} preview={4} />
			<Example label="Latest message" start={13} />
		</>
	)
}
