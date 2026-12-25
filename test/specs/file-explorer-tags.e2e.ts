import { browser, expect } from '@wdio/globals'

/** The label next to each file in the file explorer, or null for files without one. */
function readTags() {
	return browser.executeObsidian(({ app }) => {
		const tags: Record<string, string | null> = {}
		for (const leaf of app.workspace.getLeavesOfType('file-explorer')) {
			const { fileItems } = leaf.view as unknown as {
				fileItems: Record<string, { selfEl: HTMLElement }>
			}
			for (const [path, item] of Object.entries(fileItems)) {
				const found = Array.from(item.selfEl.querySelectorAll('.nav-file-tag'))
				tags[path] = found.length ? found.map((el) => el.textContent).join(',') : null
			}
		}
		return tags
	})
}

async function expectTag(path: string, tag: string | null) {
	await browser.waitUntil(async () => (await readTags())[path] === tag, {
		timeoutMsg: `expected ${path} to be labelled ${tag}`,
	})
}

describe('File explorer labels', () => {
	before(async () => {
		await browser.reloadObsidian({ vault: 'test/vaults/default', plugins: ['my-tldraw'] })
		await browser.executeObsidian(async ({ app }) => {
			await app.vault.create('drawing.md', '---\ntldraw-file: true\n---\n')
			await app.vault.create('note.md', 'Just a note\n')
		})
	})

	it('labels markdown drawings and leaves other files alone', async () => {
		await expectTag('drawing.md', 'tldraw')
		// Obsidian adds this one itself, some time after the plugin registers the extension.
		await expectTag('current-schema.tldr', 'tldr')
		expect((await readTags())['note.md']).toBe(null)
	})

	it('keeps the label through a rename', async () => {
		await browser.executeObsidian(({ app }) =>
			app.vault.rename(app.vault.getFileByPath('drawing.md')!, 'renamed.md')
		)
		await expectTag('renamed.md', 'tldraw')
	})

	it('follows the frontmatter', async () => {
		await browser.executeObsidian(({ app }) =>
			app.vault.modify(app.vault.getFileByPath('renamed.md')!, 'No longer a drawing\n')
		)
		await expectTag('renamed.md', null)
	})
})
