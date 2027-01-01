import type { Server } from 'http'
import { FileSystemAdapter, Notice, Platform } from 'obsidian'
import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { createRoot, Root } from 'react-dom/client'
import type TldrawPlugin from 'src/plugin/TldrawPlugin'
import { FEEDBACK_DEFAULTS } from 'src/plugin/settings/settings-types'
import { ConsoleCapture } from './console-capture'
import { createFeedbackTool, FeedbackMode } from 'src/tldraw/feedback/feedback-tool'
import { FeedbackOverlay } from './FeedbackOverlay'
import { FeedbackSection } from './FeedbackSection'
import { ScreenshotRequest, startMcpServer } from './mcp-server'
import { captureOnDemand, electronScreenshotProvider } from './screenshot'
import { CaptureContext } from './snapshot'
import { FeedbackStore, NodeFeedbackBackend } from './store'
import { EditorRegistry } from './targets'

interface FeedbackConfig {
	port: number
	logDir: string
}

interface Running {
	config: FeedbackConfig
	store: FeedbackStore
	server?: Server
	root: Root
	container: HTMLElement
}

/** Settings changes like typing a path fire per keystroke; wait for them to settle. */
const RESTART_DELAY_MS = 500

/**
 * Owns feedback mode for the plugin: the console capture, the comment log, the full-window
 * overlay, and the MCP server. Follows the "Feedback" settings, starting and stopping as they change.
 */
export class PluginFeedback {
	readonly registry = new EditorRegistry()
	readonly mode = new FeedbackMode()
	/** Always registered with tldraw so views opened before enabling don't break; only shown when enabled. */
	readonly tool = createFeedbackTool(this.mode)
	readonly #console = new ConsoleCapture()
	#running?: Running
	readonly #storeListeners = new Set<() => void>()
	#timer?: number
	#queue = Promise.resolve()

	constructor(private readonly plugin: TldrawPlugin) {}

	get enabled() {
		return (
			Platform.isDesktopApp && (this.plugin.settingsManager.settings.feedback?.enabled ?? FEEDBACK_DEFAULTS.enabled)
		)
	}

	/** Called on load and on every settings change. */
	sync(immediate = false) {
		window.clearTimeout(this.#timer)
		if (immediate) return this.#enqueue()
		this.#timer = window.setTimeout(() => void this.#enqueue(), RESTART_DELAY_MS)
		return this.#queue
	}

	/** The comment log while feedback is running, for the outline panel's Feedback section. */
	get store() {
		return this.#running?.store
	}

	subscribeStore(listener: () => void) {
		this.#storeListeners.add(listener)
		return () => {
			this.#storeListeners.delete(listener)
		}
	}

	toggle() {
		if (!this.#running) {
			new Notice('Turn on feedback in the tldraw plugin settings first.')
			return
		}
		this.mode.set(!this.mode.active)
	}

	async dispose() {
		window.clearTimeout(this.#timer)
		await this.#queue
		await this.#stop()
	}

	#enqueue() {
		this.#queue = this.#queue.then(() => this.#apply()).catch((e) => console.error('[feedback]', e))
		return this.#queue
	}

	async #apply() {
		const config = this.#config()
		if (!config) return this.#stop()
		const current = this.#running?.config
		if (current && current.port === config.port && current.logDir === config.logDir) return
		await this.#stop()
		await this.#start(config)
	}

	#config(): FeedbackConfig | undefined {
		if (!this.enabled) return undefined
		const settings = { ...FEEDBACK_DEFAULTS, ...this.plugin.settingsManager.settings.feedback }
		return { port: settings.port, logDir: settings.logDir || this.#defaultLogDir() }
	}

	#defaultLogDir() {
		const adapter = this.plugin.app.vault.adapter
		const base = adapter instanceof FileSystemAdapter ? adapter.getBasePath() : ''
		return [
			base,
			this.plugin.app.vault.configDir,
			'plugins',
			this.plugin.manifest.id,
			'feedback',
		].join('/')
	}

	async #start(config: FeedbackConfig) {
		const store = new FeedbackStore(new NodeFeedbackBackend(config.logDir))
		await store.load()
		this.#console.install(console, window)

		const ctx: CaptureContext = {
			registry: this.registry,
			console: this.#console,
			screenshots: electronScreenshotProvider(),
			pluginVersion: this.plugin.manifest.version,
			getGitCommit: () => gitCommit(config.logDir),
		}

		const container = document.body.createDiv({ cls: 'ptl-feedback-host' })
		const root = createRoot(container)
		root.render(<OverlayHost ctx={ctx} store={store} mode={this.mode} />)

		const takeScreenshot = (request: ScreenshotRequest) =>
			captureOnDemand(ctx.screenshots, window, request)
		const server = await startMcpServer(
			store,
			config.port,
			this.plugin.manifest.version,
			takeScreenshot
		).catch((e: unknown) => {
			const reason =
				(e as { code?: string }).code === 'EADDRINUSE' ? `port ${config.port} is in use` : String(e)
			new Notice(`Feedback: couldn't start the MCP server (${reason}). Comments are still saved.`)
			return undefined
		})

		this.#running = { config, store, server, root, container }
		this.#storeListeners.forEach((listener) => listener())
	}

	async #stop() {
		const running = this.#running
		if (!running) return
		this.#running = undefined
		this.#storeListeners.forEach((listener) => listener())
		this.mode.set(false)
		this.#console.dispose()
		running.root.unmount()
		running.container.remove()
		await new Promise<void>((resolve) => {
			if (!running.server) return resolve()
			running.server.close(() => resolve())
			// Drop held-open wait_for_comment requests so close() doesn't hang.
			running.server.closeAllConnections()
		})
	}
}

/** The outline panel's Feedback section, shown only while feedback is running. */
export function PluginFeedbackSection({
	feedback,
	filePath,
}: {
	feedback: PluginFeedback
	filePath?: string
}) {
	const store = useSyncExternalStore(
		(cb) => feedback.subscribeStore(cb),
		() => feedback.store
	)
	if (!store) return null
	return <FeedbackSection store={store} filePath={filePath} />
}

function OverlayHost({
	ctx,
	store,
	mode,
}: {
	ctx: CaptureContext
	store: FeedbackStore
	mode: FeedbackMode
}) {
	const active = useSyncExternalStore(
		(cb) => mode.subscribe(cb),
		() => mode.active
	)
	return (
		<FeedbackOverlay
			ctx={ctx}
			store={store}
			active={active}
			onActiveChange={(value) => mode.set(value)}
		/>
	)
}

/** HEAD of the repo the log lives in, so a comment says which code it was made against. */
function gitCommit(dir: string) {
	try {
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- Load desktop modules only on demand.
		const { existsSync } = require('fs') as typeof import('fs')
		if (!existsSync(dir)) return undefined
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- Load desktop modules only on demand.
		const { execFileSync } = require('child_process') as typeof import('child_process')
		return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
			cwd: dir,
			encoding: 'utf8',
			timeout: 2000,
		}).trim()
	} catch {
		return undefined
	}
}
