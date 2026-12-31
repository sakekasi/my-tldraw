import {
	createTLSchema,
	createTLStore,
	IndexKey,
	PageRecordType,
	TLPageId,
	TLShape,
	toRichText,
} from 'tldraw'
import { describe, expect, it, vi } from 'vitest'
import { migrateTldrawFileDataIfNecessary } from 'src/plugin/document/migrate/tl-data-to-tlstore'

function drawingWithText(props: Record<string, unknown>) {
	const store = createTLStore()
	store.put([
		{
			...PageRecordType.create({ name: 'Page 1', index: 'a1' as IndexKey }),
			id: 'page:page' as TLPageId,
		},
	])
	return {
		tldrawFileFormatVersion: 1 as const,
		schema: createTLSchema().serialize(),
		records: [
			...store.allRecords(),
			{
				id: 'shape:text',
				typeName: 'shape',
				type: 'text',
				parentId: 'page:page',
				index: 'a1',
				x: 0,
				y: 0,
				rotation: 0,
				isLocked: false,
				opacity: 1,
				meta: {},
				props: {
					color: 'black',
					size: 'm',
					font: 'draw',
					textAlign: 'start',
					w: 50,
					richText: toRichText('hi'),
					scale: 1,
					autoSize: true,
					...props,
				},
			} as unknown as TLShape,
		],
	}
}

describe('migrateTldrawFileDataIfNecessary', () => {
	it('opens drawings that use a font missing from the vault, and keeps the font', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => {})
		for (const font of ['equity-400', 'some-new-font']) {
			const file = drawingWithText({ font })
			for (const data of [file, JSON.stringify(file)]) {
				const shape = migrateTldrawFileDataIfNecessary(data).get('shape:text' as TLShape['id'])
				expect(shape?.props).toMatchObject({ font })
			}
		}
	})

	it('still rejects drawings with other invalid values', () => {
		expect(() => migrateTldrawFileDataIfNecessary(drawingWithText({ w: 'wide' }))).toThrow(
			'Unable to parse'
		)
	})
})
