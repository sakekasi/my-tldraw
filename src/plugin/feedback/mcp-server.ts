import type { IncomingMessage, Server, ServerResponse } from 'http'
import { summarizeComment } from './comment-log'
import { ATTACHMENT_FILES, FeedbackStore } from './store'
import { FeedbackComment } from './types'

export interface ScreenshotRequest {
	/** CSS selector; crops to the first matching element's bounding box. */
	selector?: string
	/** Screen-space box in CSS pixels. */
	region?: { x: number; y: number; w: number; h: number }
	padding?: number
}

/** Captures the running app as PNG. Throws (with a readable message) when it can't. */
export type TakeScreenshot = (request: ScreenshotRequest) => Promise<Blob>

/**
 * A minimal MCP server (JSON-RPC over Streamable HTTP, JSON responses only, no SSE) exposing the
 * feedback log to Claude Code:
 *
 *   claude mcp add --transport http tldraw-feedback http://127.0.0.1:<port>/mcp
 */

const PROTOCOL_VERSION = '2025-06-18'
const DEFAULT_WAIT_SECONDS = 300
const MAX_WAIT_SECONDS = 1800

interface JsonRpcRequest {
	jsonrpc: '2.0'
	id?: string | number | null
	method: string
	params?: Record<string, unknown>
}

type ToolContent =
	{ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }

interface ToolResult {
	content: ToolContent[]
	isError?: boolean
}

const TOOLS = [
	{
		name: 'wait_for_comment',
		description:
			'Block until the user leaves a feedback comment on the running tldraw plugin, then return it with its anchor, ' +
			'app snapshot (editor state, shape records, DOM info, console) and screenshots. Open comments not yet ' +
			'delivered by this tool are returned immediately. Returns "no comment" on timeout, and the connection drops ' +
			'if Obsidian reloads the plugin; in both cases just call it again. After acting on a comment, call resolve_comment.',
		inputSchema: {
			type: 'object',
			properties: {
				timeout_seconds: {
					type: 'number',
					description: `How long to wait (default ${DEFAULT_WAIT_SECONDS}, max ${MAX_WAIT_SECONDS}).`,
				},
			},
		},
	},
	{
		name: 'list_comments',
		description: 'List feedback comments (summaries only). Use get_comment for full context.',
		inputSchema: {
			type: 'object',
			properties: { status: { type: 'string', enum: ['open', 'resolved'] } },
		},
	},
	{
		name: 'get_comment',
		description:
			'Get one feedback comment with its full snapshot and screenshots, plus file paths for large attachments ' +
			'like the full store snapshot (store.json).',
		inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
	},
	{
		name: 'resolve_comment',
		description:
			'Mark a feedback comment resolved with a one-line note (e.g. what changed, or a commit hash).',
		inputSchema: {
			type: 'object',
			properties: { id: { type: 'string' }, note: { type: 'string' } },
			required: ['id', 'note'],
		},
	},
	{
		name: 'take_screenshot',
		description:
			'Capture the running Obsidian window right now (Electron capturePage, real pixels), e.g. to check a fix ' +
			'after the plugin reloads. Optionally crop to a CSS selector or a screen-space region (CSS pixels).',
		inputSchema: {
			type: 'object',
			properties: {
				selector: {
					type: 'string',
					description: 'Crop to the first element matching this selector.',
				},
				region: {
					type: 'object',
					properties: {
						x: { type: 'number' },
						y: { type: 'number' },
						w: { type: 'number' },
						h: { type: 'number' },
					},
					required: ['x', 'y', 'w', 'h'],
				},
				padding: {
					type: 'number',
					description: 'Padding around the crop in CSS pixels (default 24).',
				},
			},
		},
	},
]

export function createMcpHandler(
	store: FeedbackStore,
	serverVersion = '0.0.0',
	takeScreenshot?: TakeScreenshot
) {
	// Comments already handed out by wait_for_comment during this server's lifetime.
	const delivered = new Set<string>()

	async function commentResult(comment: FeedbackComment): Promise<ToolResult> {
		const paths = Object.fromEntries(
			Object.entries(ATTACHMENT_FILES).map(([key, name]) => [
				key,
				store.backend.attachmentPath?.(comment.id, name),
			])
		)
		const images = await Promise.all(
			[ATTACHMENT_FILES.regionPng, ATTACHMENT_FILES.fullPng].map(async (name) => {
				const data = await store.backend.readAttachment(comment.id, name)
				return data
					? ({ type: 'image', data: toBase64(data), mimeType: 'image/png' } as const)
					: undefined
			})
		)
		return {
			content: [
				{ type: 'text', text: JSON.stringify({ ...comment, attachmentPaths: paths }, null, 2) },
				...images.filter((image) => image !== undefined),
			],
		}
	}

	async function waitForComment(
		args: Record<string, unknown>,
		signal?: AbortSignal
	): Promise<ToolResult> {
		const pending = store.list('open').find((c) => !delivered.has(c.id))
		const seconds = Math.min(Number(args.timeout_seconds) || DEFAULT_WAIT_SECONDS, MAX_WAIT_SECONDS)
		const comment = pending ?? (await store.waitForNext(seconds * 1000, signal))
		if (!comment) return text('No comment yet. Call wait_for_comment again to keep waiting.')
		delivered.add(comment.id)
		return commentResult(comment)
	}

	async function screenshot(args: Record<string, unknown>): Promise<ToolResult> {
		if (!takeScreenshot) return error('Screenshots are not available in this environment.')
		const blob = await takeScreenshot({
			selector: typeof args.selector === 'string' ? args.selector : undefined,
			region: isRegion(args.region) ? args.region : undefined,
			padding: typeof args.padding === 'number' ? args.padding : undefined,
		})
		const data = new Uint8Array(await blob.arrayBuffer())
		return { content: [{ type: 'image', data: toBase64(data), mimeType: 'image/png' }] }
	}

	async function callTool(
		name: string,
		args: Record<string, unknown>,
		signal?: AbortSignal
	): Promise<ToolResult> {
		if (name === 'wait_for_comment') return waitForComment(args, signal)
		if (name === 'list_comments') {
			const status = args.status === 'open' || args.status === 'resolved' ? args.status : undefined
			return text(JSON.stringify(store.list(status).map(summarizeComment), null, 2))
		}
		if (name === 'get_comment') {
			const comment = store.get(String(args.id))
			if (!comment) return error(`No comment with id ${String(args.id)}`)
			return commentResult(comment)
		}
		if (name === 'resolve_comment') {
			const resolved = await store
				.resolve(String(args.id), typeof args.note === 'string' ? args.note : '')
				.catch(() => undefined)
			if (!resolved) return error(`No comment with id ${String(args.id)}`)
			return text(`Resolved ${resolved.id}.`)
		}
		if (name === 'take_screenshot') return screenshot(args)
		return error(`Unknown tool ${name}`)
	}

	/** Handles one JSON-RPC message. Returns undefined for notifications (no response body). */
	return async function handle(message: JsonRpcRequest, signal?: AbortSignal) {
		if (message.id === undefined || message.id === null) return undefined
		const reply = (result: unknown) => ({ jsonrpc: '2.0', id: message.id, result })
		const fail = (code: number, msg: string) => ({
			jsonrpc: '2.0',
			id: message.id,
			error: { code, message: msg },
		})

		if (message.method === 'initialize') {
			const requested = message.params?.protocolVersion
			return reply({
				protocolVersion: typeof requested === 'string' ? requested : PROTOCOL_VERSION,
				capabilities: { tools: {} },
				serverInfo: { name: 'tldraw-feedback', version: serverVersion },
				instructions:
					'Feedback comments the user leaves on the running My Tldraw Obsidian plugin. Each comment has an anchor ' +
					'(canvas shapes or a UI element) and a snapshot of the app at that moment. Typical loop: ' +
					'wait_for_comment → change the plugin code → resolve_comment → wait_for_comment.',
			})
		}
		if (message.method === 'ping') return reply({})
		if (message.method === 'tools/list') return reply({ tools: TOOLS })
		if (message.method === 'tools/call') {
			const name = typeof message.params?.name === 'string' ? message.params.name : ''
			const args = (message.params?.arguments ?? {}) as Record<string, unknown>
			try {
				return reply(await callTool(name, args, signal))
			} catch (e) {
				return reply(error(e instanceof Error ? e.message : String(e)))
			}
		}
		return fail(-32601, `Method not found: ${message.method}`)
	}
}

function text(value: string): ToolResult {
	return { content: [{ type: 'text', text: value }] }
}

function error(value: string): ToolResult {
	return { content: [{ type: 'text', text: value }], isError: true }
}

function isRegion(value: unknown): value is NonNullable<ScreenshotRequest['region']> {
	if (!value || typeof value !== 'object') return false
	const box = value as Record<string, unknown>
	return ['x', 'y', 'w', 'h'].every((key) => typeof box[key] === 'number')
}

function toBase64(data: Uint8Array) {
	if (typeof Buffer !== 'undefined') return Buffer.from(data).toString('base64')
	return btoa(Array.from(data, (byte) => String.fromCharCode(byte)).join(''))
}

function readBody(req: IncomingMessage) {
	return new Promise<string>((resolve, reject) => {
		const chunks: Buffer[] = []
		req.on('data', (chunk: Buffer) => chunks.push(chunk))
		req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
		req.on('error', reject)
	})
}

/** Starts the HTTP server on 127.0.0.1 only. Desktop only (uses Node's http). */
export function startMcpServer(
	store: FeedbackStore,
	port: number,
	serverVersion?: string,
	takeScreenshot?: TakeScreenshot
) {
	// eslint-disable-next-line @typescript-eslint/no-require-imports -- Load desktop modules only on demand.
	const http = require('http') as typeof import('http')
	const handle = createMcpHandler(store, serverVersion, takeScreenshot)

	async function respond(req: IncomingMessage, res: ServerResponse) {
		if (req.url?.split('?')[0] !== '/mcp') {
			res.writeHead(404).end()
			return
		}
		// Browsers can reach localhost too; only accept requests that don't come from a web page.
		if (
			req.headers.origin &&
			!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.origin)
		) {
			res.writeHead(403).end()
			return
		}
		if (req.method !== 'POST') {
			res.writeHead(405, { Allow: 'POST' }).end()
			return
		}

		const abort = new AbortController()
		res.on('close', () => abort.abort())

		let parsed: JsonRpcRequest | JsonRpcRequest[]
		try {
			parsed = JSON.parse(await readBody(req)) as JsonRpcRequest | JsonRpcRequest[]
		} catch {
			res.writeHead(400, { 'Content-Type': 'application/json' }).end(
				JSON.stringify({
					jsonrpc: '2.0',
					id: null,
					error: { code: -32700, message: 'Parse error' },
				})
			)
			return
		}

		const messages = Array.isArray(parsed) ? parsed : [parsed]
		const responses = (await Promise.all(messages.map((m) => handle(m, abort.signal)))).filter(
			Boolean
		)
		if (responses.length === 0) {
			res.writeHead(202).end()
			return
		}
		const body = Array.isArray(parsed) ? responses : responses[0]
		res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
	}

	const server: Server = http.createServer((req, res) => {
		void respond(req, res).catch(() => res.writeHead(500).end())
	})

	// Long waits are the point of wait_for_comment; don't let Node cut them off.
	server.requestTimeout = 0
	server.headersTimeout = 0

	return new Promise<Server>((resolve, reject) => {
		server.once('error', reject)
		server.listen(port, '127.0.0.1', () => {
			server.off('error', reject)
			resolve(server)
		})
	})
}
