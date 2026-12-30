import { Notice } from 'obsidian'
import { Conversation, Session } from './model'
import { ConversationStorage } from './storage'
import type { Action, Effect } from './workspace'

type Entry = { pending: Promise<Session>; session?: Session }
type SessionEffect = Exclude<Effect, { type: 'CenterOn' | 'RevealSidebar' }>

// Live handles stay outside the model. A path barrier prevents a rapid
// reopen from reading the previous session's unfinished writes.
export class Sessions {
	private entries = new Map<number, Entry>()
	private barriers = new Map<string, Promise<void>>()
	constructor(
		private storage: ConversationStorage,
		private dispatch: (a: Action) => void,
		private navigate: (id: number, thread: Conversation) => void
	) {}
	get(id?: number) {
		return id === undefined ? undefined : this.entries.get(id)?.session
	}

	private async read(path: string, id?: number) {
		await this.barriers.get(path)
		const model = await this.storage.load(path, (file, error) => {
			console.error(error)
			new Notice('Could not read ' + file)
		})
		return new Session(
			model,
			{
				local: (m) => this.storage.local(m),
				save: (m, key) => this.storage.save(m, key),
				onError: (error) => {
					console.error(error)
					new Notice('Conversation could not be saved')
				},
			},
			(thread) => {
				if (id !== undefined) this.navigate(id, thread)
			}
		)
	}

	private wait(path: string, work: Promise<void>) {
		const barrier = work
			.catch((error) => {
				console.error(error)
				new Notice('Could not finish saving conversations')
			})
			.finally(() => {
				if (this.barriers.get(path) === barrier) this.barriers.delete(path)
			})
		this.barriers.set(path, barrier)
	}

	run(e: SessionEffect) {
		switch (e.type) {
			case 'ShowThread':
				this.get(e.id)?.view({ detail: e.threadId, popup: undefined })
				break
			case 'TogglePins': {
				const session = this.get(e.id)
				session?.view({ visible: !session.snapshot().ui.visible, popup: undefined })
				break
			}
			case 'ResolveDeleted':
				void this.entries.get(e.id)?.pending.then(
					(s) => s.dispatch({ type: 'Deleted', shapeId: e.shapeId, now: e.now }),
					() => {}
				)
				break
			case 'EnsureSession': {
				const entry: Entry = { pending: this.read(e.path, e.id) }
				this.entries.set(e.id, entry)
				void entry.pending.then(
					(session) => {
						entry.session = session
						this.dispatch({ type: 'SessionReady', id: e.id })
					},
					(error) => {
						console.error(error)
						this.entries.delete(e.id)
						this.dispatch({ type: 'SessionFailed', id: e.id })
					}
				)
				break
			}
			case 'ClosePopover':
				this.get(e.id)?.view({ popup: undefined, hoveredConversationId: undefined })
				break
			case 'ReleaseWhenSettled': {
				const entry = this.entries.get(e.id)
				this.entries.delete(e.id)
				if (entry)
					this.wait(
						e.path,
						entry.pending.then(
							(s) => s.settled(),
							() => {}
						)
					)
				break
			}
			case 'MoveStorage': {
				const entry = e.id === undefined ? undefined : this.entries.get(e.id)
				const pending = entry?.pending ?? this.read(e.old)
				const moved = pending.then(async (session) => {
					if (await session.rename(e.path)) this.storage.clearLocal(e.old)
					return session
				})
				if (entry) entry.pending = moved
				this.wait(
					e.path,
					moved.then(() => {})
				)
				break
			}
		}
	}
}
