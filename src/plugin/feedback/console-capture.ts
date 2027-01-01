import { ConsoleEntry } from './types'

const LEVELS = ['log', 'info', 'warn', 'error', 'debug'] as const

/** Fixed-size buffer that keeps the most recent entries. */
export class RingBuffer<T> {
	#items: T[] = []
	constructor(readonly capacity: number) {}

	push(item: T) {
		this.#items.push(item)
		if (this.#items.length > this.capacity) this.#items.shift()
	}

	toArray() {
		return [...this.#items]
	}
}

export function formatConsoleArgs(args: unknown[]): string {
	return args
		.map((arg) => {
			if (typeof arg === 'string') return arg
			if (arg instanceof Error) return `${arg.name}: ${arg.message}`
			try {
				return JSON.stringify(arg)
			} catch {
				return String(arg)
			}
		})
		.join(' ')
		.slice(0, 2000)
}

function stackOf(args: unknown[]) {
	return args.find((arg): arg is Error => arg instanceof Error)?.stack
}

/**
 * Records console output and uncaught errors from the moment it's installed, so a comment
 * made later still carries the history that led up to it.
 */
export class ConsoleCapture {
	readonly buffer: RingBuffer<ConsoleEntry>
	#restore: (() => void)[] = []

	constructor(
		capacity = 200,
		private readonly now = () => new Date()
	) {
		this.buffer = new RingBuffer(capacity)
	}

	record(level: ConsoleEntry['level'], message: string, stack?: string) {
		this.buffer.push({ at: this.now().toISOString(), level, message, stack })
	}

	install(target: Console = console, win?: Window) {
		LEVELS.forEach((level) => {
			// eslint-disable-next-line @typescript-eslint/unbound-method -- Called with target via apply and restored by identity.
			const original = target[level]
			target[level] = (...args: unknown[]) => {
				this.record(level, formatConsoleArgs(args), stackOf(args))
				original.apply(target, args)
			}
			this.#restore.push(() => {
				target[level] = original
			})
		})

		if (!win) return this

		const onError = (event: ErrorEvent) =>
			this.record(
				'uncaught',
				event.message,
				event.error instanceof Error ? event.error.stack : undefined
			)
		const onRejection = (event: PromiseRejectionEvent) =>
			this.record(
				'unhandledrejection',
				formatConsoleArgs([event.reason]),
				event.reason instanceof Error ? event.reason.stack : undefined
			)
		win.addEventListener('error', onError)
		win.addEventListener('unhandledrejection', onRejection)
		this.#restore.push(() => {
			win.removeEventListener('error', onError)
			win.removeEventListener('unhandledrejection', onRejection)
		})
		return this
	}

	entries() {
		return this.buffer.toArray()
	}

	dispose() {
		this.#restore.forEach((restore) => restore())
		this.#restore = []
	}
}
