import * as React from 'react'
import { Icon } from '../components/atoms/Icon'
import { TextInput } from '../components/atoms/TextInput'
import { Conversation, Message, Session, draft, inbox, sent, title } from './model'
function MessageRow({ message: m }: { message: Message }) {
	const [result, setResult] = React.useState('')
	React.useEffect(() => {
		if (result) {
			const timer = setTimeout(() => setResult(''), 1800)
			return () => clearTimeout(timer)
		}
	}, [result])
	async function copy() {
		try {
			await navigator.clipboard.writeText(m.body)
			setResult('Copied')
		} catch {
			setResult('Copy failed')
		}
	}
	return (
		<article className={m.authorId === 'self' ? 'cc-message cc-self' : 'cc-message'}>
			<div className="cc-body">{m.body}</div>
			<div className="cc-meta">
				{m.editedAt && <span>Edited</span>}
				<time dateTime={m.sentAt ?? m.createdAt}>
					{new Date(m.sentAt ?? m.createdAt).toLocaleTimeString(undefined, {
						hour: 'numeric',
						minute: '2-digit',
					})}
				</time>
				<button aria-label="Copy message" title="Copy message" onClick={copy}>
					<Icon path="M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 16q-2 0-2-2V5q0-2 2-2h10q2 0 2 2" />
				</button>
				<span role="status">{result}</span>
			</div>
		</article>
	)
}

export function Detail({ state, t }: { state: Session } & { t: Conversation }) {
	const m = state.snapshot()
	const text = draft(m, t)?.body ?? ''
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
	const log = React.useRef<HTMLDivElement>(null)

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
				{sent(m, t).map((m) => (
					<MessageRow key={m.id} message={m} />
				))}
			</div>
			{m.ui.errors[t.id] && <small role="alert">{m.ui.errors[t.id]}</small>}
			{t.status === 'resolved' ? (
				<small>Resolved · Reopen to reply</small>
			) : (
				<div className="cc-compose">
					<TextInput
						multiline
						label="Message"
						readOnly={busy}
						autoFocus={!t.sentMessageIds.length}
						placeholder={t.sentMessageIds.length ? 'Reply…' : 'Ask a question…'}
						value={text}
						onEdit={edit}
						rightButton={{
							label: 'Send',
							icon: 'arrowUp',
							disabled: busy || !text.trim(),
							onClick: send,
						}}
						onKeyDown={(e) => {
							if (
								e.key === 'Enter' &&
								!e.nativeEvent.isComposing &&
								!e.shiftKey &&
								(e.ctrlKey || e.metaKey || !window.matchMedia('(pointer: coarse)').matches)
							) {
								e.preventDefault()
								if (!busy && text.trim()) send()
							}
						}}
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
					<Detail state={state} t={selected} />
				</>
			)}
		</div>
	)
}
