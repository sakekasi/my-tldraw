import { createShapeId } from 'tldraw'
import { describe, expect, it } from 'vitest'
import { createCommentId, foldLog, parseLog, serializeEvent } from 'src/plugin/feedback/comment-log'
import { ConsoleCapture, formatConsoleArgs, RingBuffer } from 'src/plugin/feedback/console-capture'
import { createMcpHandler, startMcpServer } from 'src/plugin/feedback/mcp-server'
import { FeedbackStore, MemoryFeedbackBackend } from 'src/plugin/feedback/store'
import { chooseShapes, lassoBounds } from 'src/plugin/feedback/targets'
import { FeedbackComment } from 'src/plugin/feedback/types'

function makeComment(id: string, text = 'make this bigger'): FeedbackComment {
	return {
		id,
		createdAt: '2026-10-16T10:00:00.000Z',
		text,
		status: 'open',
		anchor: {
			kind: 'ui',
			selector: 'div.tlui-toolbar',
			screenBounds: { x: 0, y: 0, w: 10, h: 10 },
		},
		snapshot: {
			lasso: [],
			screenBounds: { x: 0, y: 0, w: 10, h: 10 },
			viewport: { width: 800, height: 600, devicePixelRatio: 2 },
			theme: 'light',
			console: [{ at: '2026-10-16T09:59:00.000Z', level: 'error', message: 'boom' }],
		},
	}
}

async function makeStore() {
	const backend = new MemoryFeedbackBackend()
	const store = new FeedbackStore(backend)
	await store.load()
	return { backend, store }
}

describe('comment log', () => {
	it('folds comment and resolve events into current state', () => {
		const { status: _s, ...a } = makeComment('a')
		const { status: _t, ...b } = makeComment('b')
		const comments = foldLog([
			{ type: 'comment', comment: a },
			{ type: 'comment', comment: b },
			{ type: 'resolve', id: 'a', at: '2026-10-16T11:00:00.000Z', note: 'fixed in abc123' },
			{ type: 'resolve', id: 'missing', at: '2026-10-16T11:00:00.000Z', note: 'ignored' },
		])
		expect(comments.map((c) => [c.id, c.status, c.resolution?.note])).toEqual([
			['a', 'resolved', 'fixed in abc123'],
			['b', 'open', undefined],
		])
	})

	it('round-trips through JSONL and skips corrupt lines', () => {
		const event = { type: 'resolve', id: 'a', at: 'now', note: 'n' } as const
		const text = serializeEvent(event) + '{"type":"comm' + '\n\n'
		expect(parseLog(text)).toEqual([event])
	})

	it('creates sortable ids', () => {
		expect(createCommentId(new Date('2026-10-16T14:23:01.123Z'), () => 0.5)).toBe(
			'fb-20261016-142301-7fff'
		)
	})
})

describe('console capture', () => {
	it('keeps only the most recent entries', () => {
		const buffer = new RingBuffer<number>(2)
		;[1, 2, 3].forEach((n) => buffer.push(n))
		expect(buffer.toArray()).toEqual([2, 3])
	})

	it('records console calls and still forwards them', () => {
		const calls: unknown[][] = []
		const fake = {
			log: (...a: unknown[]) => calls.push(a),
			info() {},
			warn() {},
			error(..._a: unknown[]) {},
			debug() {},
		}
		const capture = new ConsoleCapture(10, () => new Date('2026-10-16T00:00:00.000Z')).install(
			fake as unknown as Console
		)
		fake.log('hello', { a: 1 })
		fake.error(new Error('bad'))
		expect(calls).toEqual([['hello', { a: 1 }]])
		expect(capture.entries().map((e) => [e.level, e.message])).toEqual([
			['log', 'hello {"a":1}'],
			['error', 'Error: bad'],
		])
		expect(capture.entries()[1].stack).toContain('Error: bad')
		capture.dispose()
		fake.log('after')
		expect(capture.entries()).toHaveLength(2)
	})

	it('formats circular values without throwing', () => {
		const circular: Record<string, unknown> = {}
		circular.self = circular
		expect(formatConsoleArgs([circular])).toBe('[object Object]')
	})
})

describe('chooseShapes', () => {
	const frame = createShapeId('frame')
	const child = createShapeId('child')
	const other = createShapeId('other')
	const candidates = [
		{ id: frame, parentId: 'page:1', bounds: { x: 0, y: 0, w: 100, h: 100 } },
		{ id: child, parentId: frame, bounds: { x: 10, y: 10, w: 20, h: 20 } },
		{ id: other, parentId: 'page:1', bounds: { x: 200, y: 0, w: 50, h: 50 } },
	]

	it('prefers shapes fully inside the lasso and drops children of picked shapes', () => {
		expect(chooseShapes(candidates, { x: -5, y: -5, w: 120, h: 120 })).toEqual([frame])
	})

	it('falls back to overlapping shapes', () => {
		expect(chooseShapes(candidates, { x: 90, y: 0, w: 130, h: 5 })).toEqual([frame, other])
	})

	it('picks the inner shape when only it is enclosed', () => {
		expect(chooseShapes(candidates, { x: 5, y: 5, w: 30, h: 30 })).toEqual([child])
	})

	it('computes lasso bounds', () => {
		expect(
			lassoBounds([
				{ x: 3, y: 9 },
				{ x: 1, y: 4 },
				{ x: 7, y: 5 },
			])
		).toEqual({ x: 1, y: 4, w: 6, h: 5 })
	})
})

describe('feedback store', () => {
	it('persists comments and attachments and reloads from the log', async () => {
		const { backend, store } = await makeStore()
		await store.add(makeComment('a'), { regionPng: new Blob([new Uint8Array([1, 2, 3])]) })
		await store.resolve('a', 'done')

		expect(backend.files.has('a/region.png')).toBe(true)
		expect(JSON.parse(backend.files.get('a/console.json') as string)[0].message).toBe('boom')
		expect(backend.log.split('\n').filter(Boolean)).toHaveLength(2)

		const reloaded = new FeedbackStore(backend)
		await reloaded.load()
		expect(reloaded.get('a')).toMatchObject({ status: 'resolved', resolution: { note: 'done' } })
	})

	it('wakes waiters on the next comment and times out otherwise', async () => {
		const { store } = await makeStore()
		expect(await store.waitForNext(5)).toBeUndefined()
		const waiting = store.waitForNext(1000)
		await store.add(makeComment('b'))
		expect((await waiting)?.id).toBe('b')
	})
})

describe('mcp handler', () => {
	it('lists tools and ignores notifications', async () => {
		const { store } = await makeStore()
		const handle = createMcpHandler(store)
		expect(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBeUndefined()
		const init = await handle({
			jsonrpc: '2.0',
			id: 1,
			method: 'initialize',
			params: { protocolVersion: 'x' },
		})
		expect(init).toMatchObject({ result: { protocolVersion: 'x', capabilities: { tools: {} } } })
		const list = (await handle({ jsonrpc: '2.0', id: 2, method: 'tools/list' })) as {
			result: { tools: { name: string }[] }
		}
		expect(list.result.tools.map((t) => t.name)).toEqual([
			'wait_for_comment',
			'list_comments',
			'get_comment',
			'resolve_comment',
			'take_screenshot',
		])
	})

	it('takes screenshots on demand', async () => {
		const { store } = await makeStore()
		const requests: unknown[] = []
		const handle = createMcpHandler(store, '0', async (request) => {
			requests.push(request)
			return new Blob([new Uint8Array([1, 2, 3])])
		})
		const result = (await handle({
			jsonrpc: '2.0',
			id: 1,
			method: 'tools/call',
			params: { name: 'take_screenshot', arguments: { selector: '.x', region: { x: 1 } } },
		})) as { result: { content: { type: string; data?: string }[] } }
		expect(requests).toEqual([{ selector: '.x', region: undefined, padding: undefined }])
		expect(result.result.content).toEqual([{ type: 'image', data: 'AQID', mimeType: 'image/png' }])
		const unavailable = (await createMcpHandler(store)({
			jsonrpc: '2.0',
			id: 2,
			method: 'tools/call',
			params: { name: 'take_screenshot', arguments: {} },
		})) as { result: { isError?: boolean } }
		expect(unavailable.result.isError).toBe(true)
	})

	it('delivers pending comments once, then waits, then resolves', async () => {
		const { store } = await makeStore()
		await store.add(makeComment('a'), { regionPng: new Blob([new Uint8Array([9])]) })
		const handle = createMcpHandler(store)
		const call = (name: string, args: Record<string, unknown> = {}) =>
			handle({
				jsonrpc: '2.0',
				id: 1,
				method: 'tools/call',
				params: { name, arguments: args },
			}) as Promise<{
				result: { content: { type: string; text?: string; data?: string }[]; isError?: boolean }
			}>

		const first = await call('wait_for_comment')
		expect(JSON.parse(first.result.content[0].text!).id).toBe('a')
		expect(first.result.content[1]).toMatchObject({ type: 'image', data: 'CQ==' })

		const second = call('wait_for_comment', { timeout_seconds: 5 })
		await store.add(makeComment('b'))
		expect(JSON.parse((await second).result.content[0].text!).id).toBe('b')

		await call('resolve_comment', { id: 'a', note: 'fixed' })
		const open = await call('list_comments', { status: 'open' })
		expect(JSON.parse(open.result.content[0].text!).map((c: { id: string }) => c.id)).toEqual(['b'])

		expect((await call('get_comment', { id: 'nope' })).result.isError).toBe(true)
	})

	it('serves JSON-RPC over HTTP and rejects web origins', async () => {
		const { store } = await makeStore()
		const server = await startMcpServer(store, 0)
		const { port } = server.address() as { port: number }
		const url = `http://127.0.0.1:${port}/mcp`
		const post = (body: unknown, headers: Record<string, string> = {}) =>
			fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json', ...headers },
				body: JSON.stringify(body),
			})

		try {
			const res = await post({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
			expect(res.status).toBe(200)
			expect((await res.json()).result.tools).toHaveLength(5)
			expect((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202)
			expect(
				(await post({ jsonrpc: '2.0', id: 1, method: 'ping' }, { origin: 'https://evil.example' }))
					.status
			).toBe(403)
		} finally {
			server.close()
		}
	})
})
