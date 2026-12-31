import { DEFAULT_THEME, DefaultFontStyle } from 'tldraw'
import { describe, expect, it } from 'vitest'
import { addMissingFonts, parseFontFileName, registerVaultFonts } from 'src/tldraw/custom-fonts'

const fonts = DEFAULT_THEME.fonts as unknown as Record<
	string,
	{ fontFamily: string; faces?: { weight: string; style: string; src: { url: string } }[] }
>

const load = (...names: string[]) =>
	registerVaultFonts(names.map((name) => ({ ...parseFontFileName(name)!, url: name })))

describe('parseFontFileName', () => {
	it('maps file names to the ids stored in drawings', () => {
		const id = (name: string) => {
			const font = parseFontFileName(name)
			return font && `${font.family}-${font.weight}${font.italic ? ' italic' : ''}`
		}
		expect(id('EquityTextA-400.woff2')).toBe('equity-400')
		expect(id('ConcourseT-800-Italic.woff2')).toBe('concourse-800 italic')
		expect(id('ConcourseC-800.woff2')).toBe('concourse-caps-800')
		expect(id('NewFont-400.woff2')).toBe('new-font-400')
		expect(id('Shantell_Sans-Informal_Regular.woff2')).toBeNull()
		expect(id('notes.md')).toBeNull()
	})
})

describe('registering fonts', () => {
	it('substitutes the closest font until the real one is loaded', () => {
		load('ConcourseT-700.woff2', 'ConcourseT-800.woff2', 'ConcourseT-800-Italic.woff2')
		expect(fonts['concourse-700'].faces?.map((f) => [f.weight, f.style, f.src.url])).toEqual([
			['normal', 'normal', 'ConcourseT-700.woff2'],
			['bold', 'normal', 'ConcourseT-800.woff2'],
			['bold', 'italic', 'ConcourseT-800-Italic.woff2'],
		])

		const record = { props: { font: 'concourse-caps-800' } }
		expect(addMissingFonts([record, record, {}, null])).toEqual(['concourse-caps-800'])
		expect(fonts['concourse-caps-800'].fontFamily).toContain('"Concourse 800"')
		expect(addMissingFonts([record])).toEqual([])

		load('ConcourseC-800.woff2')
		expect(fonts['concourse-caps-800'].fontFamily).toContain('"Concourse Caps 800"')
		expect(
			DefaultFontStyle.values.filter((v) => (v as string) === 'concourse-caps-800')
		).toHaveLength(1)
	})
})
