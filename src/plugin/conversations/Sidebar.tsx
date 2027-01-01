import * as React from 'react'
import { Icon } from '../components/atoms/Icon'
import { TextInput } from '../components/atoms/TextInput'
import { AnnotatedComposer } from './AnnotatedComposer'
import { AnnotatedMessage } from './AnnotatedMessage'
import { AnnotationCard } from './AnnotationControls'
import type { Annotation } from './model'
import { Conversation, Message, Session, draft, inbox, sent, title } from './model'
import { usePassageVisit } from './passageVisit'
const noNotes: Annotation[] = []
function MessageRow({
	message: m,
	notes,
	visit,
	children,
}: {
	message: Message
	notes: Annotation[]
	visit: (a: Annotation) => void
	children: React.ReactNode
}) {
	const [result, setResult] = React.useState('')
	React.useEffect(() => {
		if (result) {
			const timer = setTimeout(() => setResult(''), 1800)
			return () => clearTimeout(timer)
		}
	}, [result])
	async function copy() {
		try {
			await navigator.clipboard.writeText(
				[...notes.map((a) => '> ' + a.quote.replaceAll('\n', '\n> ') + '\n' + a.comment), m.body]
					.filter(Boolean)
					.join('\n\n')
			)
			setResult('Copied')
		} catch {
			setResult('Copy failed')
		}
	}
	return (
		<article className={m.authorId === 'self' ? 'cc-message cc-self' : 'cc-message'}>
			{notes.map((a) => (
				<AnnotationCard
					key={a.id}
					quote={a.quote}
					comment={a.comment}
					selected={false}
					onClick={() => visit(a)}
				/>
			))}
			{m.body && <div className="cc-body">{children}</div>}
			<div className="cc-meta">
				{m.editedAt && <span>Edited</span>}
				<time dateTime={m.sentAt ?? m.createdAt}>
					{new Date(m.sentAt ?? m.createdAt).toLocaleTimeString(undefined, {
						hour: 'numeric',
						minute: '2-digit',
					})}
				</time>
				<button aria-label="Copy message" title="Copy message" onClick={() => void copy()}>
					<Icon path="M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 16q-2 0-2-2V5q0-2 2-2h10q2 0 2 2" />
				</button>
				<span role="status">{result}</span>
			</div>
		</article>
	)
}

export function Detail({ state, t }: { state: Session } & { t: Conversation }) {
	const m = state.snapshot()
	const log = React.useRef<HTMLDivElement>(null)
	const current = draft(m, t)
	const text = current?.body ?? ''
	const notesFor = (msg?: Message) =>
		msg?.annotationIds.map((id) => m.annotations[id]).filter(Boolean) ?? []
	const notes = React.useMemo(() => notesFor(current), [current?.annotationIds, m.annotations])
	const bySource = React.useMemo(() => {
		const groups = new Map<string, Annotation[]>()
		for (const note of notes) {
			const list = groups.get(note.sourceMessageId) ?? []
			list.push(note)
			groups.set(note.sourceMessageId, list)
		}
		return groups
	}, [notes])
	const [active, editNote] = React.useState<Annotation | null>(null)
	const { source, visitKey, show } = usePassageVisit<Annotation>()
	const [missing, setMissing] = React.useState(false)
	const writable = t.status === 'open' && !m.ui.pending[t.id]
	const focus = active ?? source
	React.useEffect(() => {
		if (!writable) editNote(null)
	}, [writable])
	React.useLayoutEffect(() => {
		if (!focus) return
		const el = log.current!
		const frame = requestAnimationFrame(() => {
			const target = el.querySelector(
				active ? '.anchored-editor' : '.passage-tint[data-active=true]'
			)
			const bounds = el.getBoundingClientRect()
			const rect = target?.getBoundingClientRect()
			setMissing(!rect || !rect.width)
			if (rect && (rect.top < bounds.top + 6 || rect.bottom > bounds.bottom - 36))
				el.scrollTop += rect.top - bounds.top + (rect.height - el.clientHeight) / 2
		})
		return () => cancelAnimationFrame(frame)
	}, [focus?.id, source, visitKey])
	function change(annotation: Annotation, remove = false) {
		state.dispatch({
			type: 'Excerpt',
			id: t.id,
			messageId: current?.id ?? crypto.randomUUID(),
			now: new Date().toISOString(),
			annotation,
			remove,
		})
		editNote(null)
	}
	const busy = !!m.ui.pending[t.id]
	function edit(body: string) {
		state.dispatch({
			type: 'Edit',
			id: t.id,
			body,
			messageId: t.draftMessageId ?? crypto.randomUUID(),
			now: new Date().toISOString(),
		})
	}
	function send() {
		state.dispatch({ type: 'Send', id: t.id, now: new Date().toISOString() })
	}
	const [below, setBelow] = React.useState(false)
	function latest() {
		const el = log.current
		if (el) el.scrollTop = el.scrollHeight
		setBelow(false)
	}
	React.useLayoutEffect(latest, [t.id, t.sentMessageIds.length])
	return (
		<div className="cc-thread">
			<div
				className="cc-history"
				ref={log}
				role="log"
				aria-label="Messages"
				onScroll={(e) => {
					const el = e.currentTarget
					setBelow(el.scrollHeight - el.scrollTop - el.clientHeight > 48)
				}}
			>
				{t.detached && <small>Shape deleted</small>}
				{sent(m, t).map((msg) => {
					const note = (
						item: NonNullable<React.ComponentProps<typeof AnnotatedMessage>['draft']>
					): Annotation => ({
						...item,
						sourceMessageId: msg.id,
						sourceRevision: item.sourceRevision ?? msg.revision ?? 0,
						prefix: item.prefix ?? '',
						suffix: item.suffix ?? '',
					})
					return (
						<MessageRow
							key={msg.id}
							message={msg}
							notes={notesFor(msg)}
							visit={(a) => {
								editNote(null)
								show(a)
							}}
						>
							<AnnotatedMessage
								compact
								body={msg.body}
								revision={msg.revision}
								annotations={bySource.get(msg.id) ?? noNotes}
								numberFor={(id) => {
									const i = notes.findIndex((a) => a.id === id)
									return i < 0 ? notes.length + 1 : i + 1
								}}
								draft={active?.sourceMessageId === msg.id ? active : null}
								visitKey={visitKey}
								highlight={source?.sourceMessageId === msg.id ? source : undefined}
								onEdit={
									writable
										? (item) => {
												show(null)
												editNote(item ? note(item) : null)
											}
										: undefined
								}
								onSave={writable ? (item) => change(note(item)) : undefined}
							/>
						</MessageRow>
					)
				})}
			</div>
			{missing && focus && (
				<small role="status">Original passage unavailable. “{focus.quote}”</small>
			)}
			{m.ui.errors[t.id] && <small role="alert">{m.ui.errors[t.id]}</small>}
			{t.status === 'resolved' ? (
				<small>Resolved · Reopen to reply</small>
			) : (
				<div className="cc-compose">
					<AnnotatedComposer
						annotations={notes}
						selected={active?.id ?? null}
						onSelect={
							busy
								? undefined
								: (id) => {
										show(null)
										editNote(notes.find((a) => a.id === id) ?? null)
									}
						}
						onRemove={
							busy
								? undefined
								: (id) => {
										for (const a of notes) if (id === null || a.id === id) change(a, true)
									}
						}
						key={t.id}
						value={text}
						placeholder={t.sentMessageIds.length ? 'Reply…' : 'Ask a question…'}
						autoFocus={!t.sentMessageIds.length}
						sendOnEnter
						onChange={busy ? undefined : edit}
						onSend={busy ? undefined : send}
					/>
					{below && (
						<button className="cc-latest" onClick={latest} aria-label="Jump to latest message">
							<Icon path="M12 4v16m-7-7 7 7 7-7" />
						</button>
					)}
				</div>
			)}
		</div>
	)
}
export function StatusButton({ state, t }: { state: Session; t: Conversation }) {
	const action = t.status === 'open' ? 'Resolve' : 'Reopen'
	return (
		<button
			aria-label={action}
			disabled={!!state.snapshot().ui.pending[t.id]}
			title={action}
			onClick={() => {
				state.dispatch({
					type: 'Status',
					id: t.id,
					status: t.status === 'open' ? 'resolved' : 'open',
					now: new Date().toISOString(),
				})
			}}
		>
			<Icon path={action === 'Resolve' ? 'M4 12l5 5L20 6' : 'M3 4v6h6M3 10a9 9 0 1 1 2 9'} />
		</button>
	)
}

export function Sidebar({ state }: { state: Session }) {
	const m = React.useSyncExternalStore(state.subscribe, state.snapshot)
	const { query, detail } = m.ui
	const threads = inbox(m)
	const selected = detail && m.conversations[detail]
	return (
		<div className="cc-panel cc-sidebar">
			<div hidden={!!selected}>
				<TextInput
					type="search"
					leftIcon="search"
					placeholder="Search conversations"
					value={query}
					onEdit={(query) => state.view({ query })}
				/>
				{!threads.length && <p>{query ? 'No matching conversations.' : 'No conversations yet.'}</p>}
				{(['open', 'resolved'] as const).map((status) => {
					const list = threads.filter((t) => t.status === status)
					return (
						<details
							key={status}
							open={m.ui[status]}
							onToggle={(e) => {
								const open = e.currentTarget.open
								if (state.snapshot().ui[status] !== open) state.view({ [status]: open })
							}}
						>
							<summary>
								{status === 'open' ? 'Open' : 'Resolved'} ({list.length})
							</summary>
							{list.map((t) => (
								<button
									key={t.id}
									onClick={() => {
										state.view({ detail: t.id, popup: undefined })
										state.navigate(t)
									}}
								>
									<span className="cc-subject">{title(m, t)}</span>
									<small>
										{t.sentMessageIds.length || 'Draft'}
										{t.sentMessageIds.length === 1
											? ' message'
											: t.sentMessageIds.length
												? ' messages'
												: ''}
									</small>
									{t.draftMessageId && !!t.sentMessageIds.length && <small>Draft</small>}
									{t.detached ? 'Shape deleted' : ''}
								</button>
							))}
						</details>
					)
				})}
			</div>
			{selected && (
				<>
					<header className="cc-heading">
						<button
							aria-label="Back to inbox"
							onClick={() => {
								state.view({ detail: undefined })
							}}
						>
							<Icon path="m15 5-7 7 7 7" />
						</button>
						<strong title={title(m, selected)}>{title(m, selected)}</strong>
						{!!selected.sentMessageIds.length && <StatusButton state={state} t={selected} />}
					</header>
					<Detail key={selected.id} state={state} t={selected} />
				</>
			)}
		</div>
	)
}
