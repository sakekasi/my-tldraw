/**
 * Runs tldraw's own license check against the addresses Obsidian uses, for the key the build would
 * use. The key itself is never printed, because CI logs on a public repository are public.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const ADDRESSES = {
	desktop: 'app://obsidian.md/index.html',
	iPhone: 'capacitor://localhost/',
	Android: 'http://localhost/',
}

const root = path.join(import.meta.dirname, '..')
const fromSecret = (process.env.TLDRAW_LICENSE_KEY ?? '').trim()
const committed = readFileSync(path.join(root, 'src/tldraw/license.ts'), 'utf8').match(
	/'(tldraw-[^']+)'/
)?.[1]
const key = fromSecret || committed
if (!key) throw new Error('No license key found')

// `LicenseManager` isn't exported, so load it from inside the installed package.
const requireFromTldraw = createRequire(
	createRequire(path.join(root, 'package.json')).resolve('tldraw')
)
const editorEntry = requireFromTldraw.resolve('@tldraw/editor')
const { LicenseManager } = requireFromTldraw(
	path.join(path.dirname(editorEntry), 'lib/license/LicenseManager.js')
)
// tldraw's messages can quote parts of a malformed key, and it reports usage over the network.
LicenseManager.prototype.outputMessages = () => {}
globalThis.fetch = async () => new Response()

async function licenseState(address: string): Promise<string> {
	const { href, hostname, protocol } = new URL(address)
	Object.assign(globalThis, { window: { location: { href, hostname, protocol } } })
	const manager = new LicenseManager(key)
	for (let i = 0; i < 100 && manager.state.get() === 'pending'; i++) {
		await new Promise((resolve) => setTimeout(resolve, 50))
	}
	return manager.state.get()
}

console.log(`Checking the ${fromSecret ? 'TLDRAW_LICENSE_KEY' : 'committed'} key`)
for (const [device, address] of Object.entries(ADDRESSES)) {
	const state = await licenseState(address)
	const ok = state.startsWith('licensed')
	console.log(`${ok ? '✓' : '✗'} ${device} (${address}): ${state}`)
	if (ok) continue
	console.log(
		`::${device === 'desktop' ? 'error' : 'warning'}::The tldraw license key doesn't cover ${device} (${address}), so drawings go blank there.`
	)
	if (device === 'desktop') process.exitCode = 1
}
