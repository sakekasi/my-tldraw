import { TFile } from 'obsidian'
import { ComponentType, useEffect } from 'react'
import TldrawPlugin from 'src/plugin/TldrawPlugin'
import { ObsidianMarkdownFileTLAssetStoreProxy } from 'src/plugin/assets/asset-store'
import { createShapeId, Editor, TLExternalContent, useEditor, VecLike } from 'tldraw'
import { copyPdfIntoVault, importPdfIntoEditor } from './import-pdf'
import { getEditorAssetProxy } from './pdf-assets'

type FilesContent = Extract<TLExternalContent<unknown>, { type: 'files' }>
type FilesHandler = (info: FilesContent) => Promise<void>

// Obsidian's drag manager describes drags that start in the file explorer. Not public API.
interface ObsidianDraggable {
	type?: string
	file?: TFile
	files?: TFile[]
}

function isPdfFile(file: File) {
	return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
}

function draggedVaultFiles(plugin: TldrawPlugin): TFile[] {
	const draggable = (plugin.app as unknown as { dragManager?: { draggable?: ObsidianDraggable | null } })
		.dragManager?.draggable
	if (!draggable) return []
	if (draggable.type === 'file' && draggable.file) return [draggable.file]
	if (draggable.type === 'files') return draggable.files ?? []
	return []
}

const MEDIA_MIME_TYPES: Record<string, string> = {
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	gif: 'image/gif',
	webp: 'image/webp',
	avif: 'image/avif',
	svg: 'image/svg+xml',
	apng: 'image/apng',
	mp4: 'video/mp4',
	webm: 'video/webm',
	mov: 'video/quicktime',
}

async function readVaultFile(plugin: TldrawPlugin, file: TFile) {
	const data = await plugin.app.vault.readBinary(file)
	return new File([data], file.name, { type: MEDIA_MIME_TYPES[file.extension.toLowerCase()] })
}

function isVaultImage(file: TFile) {
	return MEDIA_MIME_TYPES[file.extension.toLowerCase()]?.startsWith('image/') ?? false
}

/** Add vault images as linked assets, laid out in a row centered on `point`. */
async function linkVaultImages(
	editor: Editor,
	proxy: ObsidianMarkdownFileTLAssetStoreProxy,
	files: TFile[],
	point: VecLike
) {
	const assets = await Promise.all(
		files.map((file) => proxy.createImageAsset(file, { immediatelyCache: true }))
	)
	const gap = 16
	const totalWidth = assets.reduce((sum, asset) => sum + asset.props.w, 0) + gap * (assets.length - 1)
	const xs = assets.reduce<number[]>(
		(acc, asset, i) => [...acc, i === 0 ? 0 : acc[i - 1] + assets[i - 1].props.w + gap],
		[]
	)
	const shapeIds = assets.map(() => createShapeId())
	editor.run(() => {
		editor.createAssets(assets)
		editor.createShapes(
			assets.map((asset, i) => ({
				id: shapeIds[i],
				type: 'image' as const,
				x: point.x - totalWidth / 2 + xs[i],
				y: point.y - asset.props.h / 2,
				props: { assetId: asset.id, w: asset.props.w, h: asset.props.h },
			}))
		)
		editor.select(...shapeIds)
	})
}

function runInOrder<T>(items: T[], run: (item: T) => Promise<unknown>) {
	return items.reduce<Promise<unknown>>((chain, item) => chain.then(() => run(item)), Promise.resolve())
}

/**
 * Dropping a PDF, from the file explorer or from outside Obsidian, opens the import modal
 * instead of adding the file itself. Images dragged from the file explorer are linked where
 * they are; videos are read from the vault and added as media. Other files keep tldraw's usual
 * handling.
 */
export function createPdfDropHandler(plugin: TldrawPlugin, sourcePath: string): ComponentType {
	return function PdfDropHandler() {
		const editor = useEditor()

		useEffect(() => {
			// `externalContentHandlers` is internal to tldraw, but lets us defer to the default.
			const handlers = (editor as unknown as { externalContentHandlers: Record<string, FilesHandler | null | undefined> })
				.externalContentHandlers
			const previous = handlers.files

			// eslint-disable-next-line @typescript-eslint/no-misused-promises -- putExternalContent returns the promise despite the void callback type
			editor.registerExternalContentHandler('files', async (info) => {
				const pdfs = info.files.filter(isPdfFile)
				const others = info.files.filter((file) => !isPdfFile(file))

				if (others.length > 0) await previous?.({ ...info, files: others })
				if (pdfs.length === 0 || editor.getIsReadonly()) return

				const point = info.point ?? editor.getViewportPageBounds().center
				await runInOrder(pdfs, async (pdf) => {
					const file = await copyPdfIntoVault(plugin, pdf, sourcePath)
					await importPdfIntoEditor({ plugin, editor, file, point })
				})
			})

			// Drags from the file explorer carry no File objects, so catch them before tldraw
			// or Obsidian treat the drop as text.
			const container = editor.getContainer()
			const onDrop = (evt: DragEvent) => {
				const dragged = draggedVaultFiles(plugin)
				const pdfs = dragged.filter((file) => file.extension.toLowerCase() === 'pdf')
				const media = dragged.filter((file) => file.extension.toLowerCase() in MEDIA_MIME_TYPES)
				if ((pdfs.length === 0 && media.length === 0) || editor.getIsReadonly()) return

				evt.preventDefault()
				evt.stopPropagation()
				const point = editor.screenToPage({ x: evt.clientX, y: evt.clientY })
				void (async () => {
					const proxy = getEditorAssetProxy(editor)
					// Images already in the vault are linked where they are, not copied into the
					// attachment folder. Videos (and `.tldr` drawings, which have no proxy) still copy.
					const images = proxy ? media.filter((file) => isVaultImage(file)) : []
					const copied = media.filter((file) => !images.includes(file))
					if (proxy && images.length > 0) await linkVaultImages(editor, proxy, images, point)
					if (copied.length > 0) {
						const files = await Promise.all(copied.map((file) => readVaultFile(plugin, file)))
						await editor.putExternalContent({ type: 'files', files, point })
					}
					await runInOrder(pdfs, (file) => importPdfIntoEditor({ plugin, editor, file, point }))
				})()
			}
			container.addEventListener('drop', onDrop, true)

			return () => {
				container.removeEventListener('drop', onDrop, true)
				// eslint-disable-next-line @typescript-eslint/no-misused-promises -- restore the original async handler verbatim
				editor.registerExternalContentHandler('files', previous ?? null)
			}
		}, [editor])

		return null
	}
}
