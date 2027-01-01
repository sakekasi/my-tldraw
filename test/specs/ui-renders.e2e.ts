import { $, browser, expect } from '@wdio/globals'

/**
 * The plugin replaces a good deal of tldraw's UI — its own main menu, zoom menu, quick actions and
 * keyboard shortcuts dialog — and restyles tldraw internals by class name. An SDK upgrade can
 * rename or restructure any of that without breaking a single type, so this checks the pieces are
 * actually on screen.
 */
describe('Plugin UI', () => {
	before(async () => {
		await browser.reloadObsidian({
			plugins: ['my-tldraw'],
		})

		await browser.executeObsidian(async ({ app }) => {
			const plugin = (app as unknown as { plugins: { plugins: Record<string, any> } }).plugins
				.plugins['my-tldraw']
			// Otherwise creating a drawing opens the destination picker and blocks the test.
			plugin.settingsManager.settings.fileDestinations.confirmDestination = false
			const file = await plugin.createUntitledTldrFile({})
			await plugin.openTldrFile(file, 'new-tab')
		})
	})

	it('renders the canvas chrome and keeps pin controls above the style panel', async () => {
		await expect($('.tldraw-view-root')).toBeExisting()
		await expect($('.tlui-toolbar')).toBeExisting()
		await expect($('.tlui-style-panel')).toBeExisting()

		// Place the pin far enough right that its dialog overlaps the style panel.
		await $('[data-testid="tools.feedback"]').click()
		const canvas = $('.tl-canvas')
		const { width, height } = await canvas.getSize()
		await canvas.click({ x: Math.floor(width / 2) - 340, y: 192 - Math.floor(height / 2) })
		await $('.cc-popup [aria-label="Send message"]').waitForExist()
		const reachable = await browser.executeObsidian(() => {
			const send = document.querySelector('.cc-popup [aria-label="Send message"]')!
			const { x, y, width, height } = send.getBoundingClientRect()
			return send.contains(document.elementFromPoint(x + width / 2, y + height / 2))
		})
		expect(reachable).toBe(true)
		await $('.cc-popup [aria-label="Close"]').click()
	})

	it('renders the plugin main menu', async () => {
		// A real click rather than a synthetic one: the menu opens on pointer events, which an
		// in-page element.click() doesn't produce.
		// The outline panel replaces tldraw's menu zone and hosts the main menu trigger.
		await $('.ptl-outline__menu button').click()

		const menu = $('.tlui-menu')
		await menu.waitForExist({ timeout: 5000 })

		// The plugin swaps in its own main menu with these submenus. They're what disappears if its
		// component overrides stop applying.
		const text = (await menu.getText()).toLowerCase()
		expect(text).toContain('file')
		expect(text).toContain('edit')
		expect(text).toContain('view')
	})
})
