import { BoxModel, Editor, TLShapeId } from 'tldraw'

/** Captures what's on screen. In Obsidian this is a real pixel capture of the whole window. */
export interface ScreenshotProvider {
	/** Full window as PNG, or undefined when capture isn't available. */
	captureWindow(): Promise<Blob | undefined>
}

interface NativeImageLike {
	toPNG(): Uint8Array
}

interface WebContentsLike {
	capturePage(): Promise<NativeImageLike>
}

/** Uses Electron's webContents.capturePage, which sees UI chrome as well as the canvas. */
export function electronScreenshotProvider(): ScreenshotProvider | undefined {
	try {
		// eslint-disable-next-line @typescript-eslint/no-require-imports -- Load desktop modules only on demand.
		const electron = require('electron') as {
			remote?: { getCurrentWebContents(): WebContentsLike }
		}
		const webContents = electron.remote?.getCurrentWebContents()
		if (!webContents) return undefined
		return {
			async captureWindow() {
				const image = await webContents.capturePage()
				return new Blob([new Uint8Array(image.toPNG())], { type: 'image/png' })
			},
		}
	} catch {
		return undefined
	}
}

/** Crops a full-window PNG to a screen-space box (in CSS pixels), with some padding. */
export async function cropPng(full: Blob, box: BoxModel, win: Window, padding = 24) {
	const bitmap = await createImageBitmap(full)
	// The capture is in device pixels; the window may be scaled differently from devicePixelRatio.
	const scale = bitmap.width / win.innerWidth
	const x = Math.max(0, (box.x - padding) * scale)
	const y = Math.max(0, (box.y - padding) * scale)
	const w = Math.min(bitmap.width - x, (box.w + padding * 2) * scale)
	const h = Math.min(bitmap.height - y, (box.h + padding * 2) * scale)
	if (w <= 0 || h <= 0) return undefined
	const canvas = win.document.createElement('canvas')
	canvas.width = Math.round(w)
	canvas.height = Math.round(h)
	canvas.getContext('2d')?.drawImage(bitmap, x, y, w, h, 0, 0, w, h)
	bitmap.close()
	return new Promise<Blob | undefined>((resolve) =>
		canvas.toBlob((b) => resolve(b ?? undefined), 'image/png')
	)
}

/** Fallback for the canvas when there's no window capture (e.g. in the gallery). */
export async function exportShapesPng(editor: Editor, shapeIds: TLShapeId[]) {
	if (shapeIds.length === 0) return undefined
	try {
		const { blob } = await editor.toImage(shapeIds, {
			format: 'png',
			background: true,
			padding: 24,
		})
		return blob
	} catch {
		return undefined
	}
}

/** Captures the window now, optionally cropped to an element (by selector) or a screen box. */
export async function captureOnDemand(
	provider: ScreenshotProvider | undefined,
	win: Window,
	request: { selector?: string; region?: BoxModel; padding?: number }
): Promise<Blob> {
	if (!provider) throw new Error('Window capture is unavailable (no Electron webContents).')
	const full = await provider.captureWindow()
	if (!full) throw new Error('Window capture returned nothing.')
	const box = request.selector ? selectorBox(win, request.selector) : request.region
	if (!box) return full
	const cropped = await cropPng(full, box, win, request.padding)
	if (!cropped) throw new Error('Crop region is outside the window.')
	return cropped
}

function selectorBox(win: Window, selector: string): BoxModel {
	const element = win.document.querySelector(selector)
	if (!element) throw new Error(`No element matches ${selector}`)
	const { x, y, width, height } = element.getBoundingClientRect()
	return { x, y, w: width, h: height }
}
