import { DEFAULT_THEME, DefaultFontStyle, TLFontFace, TLThemeFont } from 'tldraw'

type FontStyleValue = Parameters<typeof DefaultFontStyle.setDefaultValue>[0]

/**
 * A font file in the vault, named `<Family>-<weight>.woff2` or `<Family>-<weight>-Italic.woff2`,
 * e.g. `ConcourseT-800-Italic.woff2`. Without an italic file, the browser slants the
 * upright (Concourse Caps has no italics).
 */
export type FontFile = {
	/** Style id without the weight, e.g. `concourse-caps`. This is what drawings store. */
	family: string
	/** Name shown in the style panel. */
	name: string
	weight: string
	italic: boolean
}

export type LoadedFontFile = FontFile & { url: string }

/** Families whose id in saved drawings isn't derived from the file name. */
const KNOWN_FAMILIES: Record<string, { family: string; name: string }> = {
	EquityTextA: { family: 'equity', name: 'Equity Text A' },
	ConcourseT: { family: 'concourse', name: 'Concourse' },
	ConcourseC: { family: 'concourse-caps', name: 'Concourse Caps' },
}

/** New shapes use this font when the vault has it. */
const PREFERRED_FONT = 'equity-400'

export function parseFontFileName(fileName: string): FontFile | null {
	const match = /^(.+?)-(\d{3})(-Italic)?\.woff2$/i.exec(fileName)
	if (!match) return null
	const [, stem, weight, italic] = match
	const name = stem.replace(/[-_ ]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2')
	const known = KNOWN_FAMILIES[stem] ?? { family: name.toLowerCase().replace(/ /g, '-'), name }
	return { ...known, weight, italic: italic !== undefined }
}

/** System font to fall back on while, or when, the real one isn't available. */
function systemFallback(font: string) {
	return font.startsWith('equity') ? 'serif' : 'sans-serif'
}

/**
 * Style panel labels for the custom fonts, keyed by translation id.
 */
export const customFontTranslations: Record<string, string> = {}

/** Fonts loaded from the vault, by style value. */
const vaultFonts = new Map<string, TLThemeFont>()

// `Map.groupBy` needs a newer iOS than Obsidian does.
function groupBy<T>(items: T[], keyOf: (item: T) => string) {
	const groups = new Map<string, T[]>()
	for (const item of items) {
		const group = groups.get(keyOf(item))
		if (group) group.push(item)
		else groups.set(keyOf(item), [item])
	}
	return groups
}

function toFaces(family: string, weight: 'normal' | 'bold', files: LoadedFontFile[]): TLFontFace[] {
	return files.map(({ italic, url }) => ({
		family,
		weight,
		style: italic ? 'italic' : 'normal',
		src: { url, format: 'woff2' },
	}))
}

function register(value: string, font: TLThemeFont, label: string) {
	// `resolveThemes` spreads this shared object into every editor's themes, including the ones
	// created by `TldrawImage`, so registering the fonts here makes them available everywhere.
	Object.assign(DEFAULT_THEME.fonts, { [value]: font })
	customFontTranslations[`font-style.${value}`] = label
	// Documents using a value that isn't registered fail validation.
	DefaultFontStyle.addValues(value as FontStyleValue)
}

/**
 * Add fonts to the style panel next to draw/sans/serif/mono, one option per weight.
 *
 * Italics come from the text editor's italic toggle, and bold uses the next heavier weight.
 */
export function registerVaultFonts(files: LoadedFontFile[]) {
	const families = groupBy(files, ({ family }) => family)
	for (const [id, familyFiles] of families) {
		const weights = [...groupBy(familyFiles, ({ weight }) => weight)].sort(([a], [b]) =>
			a.localeCompare(b)
		)
		weights.forEach(([weight, weightFiles], index) => {
			const label = `${weightFiles[0].name} ${weight}`
			const bolder = weights[index + 1]?.[1] ?? []
			const value = `${id}-${weight}`
			const font: TLThemeFont = {
				fontFamily: `"${label}", ${systemFallback(value)}`,
				faces: [...toFaces(label, 'normal', weightFiles), ...toFaces(label, 'bold', bolder)],
				// Themes are cloned with `structuredClone`, so the icon must be a string. `none` renders
				// an empty placeholder that `styles.css` fills with a sample of the font.
				icon: 'none',
			}
			vaultFonts.set(value, font)
			register(value, font, label)
		})
	}

	// Existing shapes keep their stored font.
	if (vaultFonts.has(PREFERRED_FONT)) {
		DefaultFontStyle.setDefaultValue(PREFERRED_FONT as FontStyleValue)
	}
}

/**
 * The loaded font that looks most like `font`: the closest family with the same weight, or a
 * system font.
 */
function substituteFor(font: string): TLThemeFont {
	const weight = font.split('-').at(-1)
	const [closest] = [...vaultFonts.keys()]
		.filter((value) => value.endsWith(`-${weight}`))
		.filter((value) => font.startsWith(value.slice(0, value.lastIndexOf('-') + 1)))
		.sort((a, b) => b.length - a.length)
	return (
		(closest && vaultFonts.get(closest)) || {
			fontFamily: systemFallback(font),
			icon: 'none',
		}
	)
}

/**
 * Accept fonts used by a drawing whose files aren't in the vault, or haven't synced to this
 * device yet. tldraw refuses the whole file over a single unknown value.
 *
 * The shapes keep the font they were saved with, so nothing is lost when the drawing is saved
 * here; they are only drawn with a substitute until the font arrives.
 *
 * @returns The fonts that were added.
 */
export function addMissingFonts(records: readonly unknown[]): string[] {
	const known = DefaultFontStyle.values as string[]
	const missing = new Set<string>()
	for (const record of records) {
		const font = (record as { props?: { font?: unknown } } | null)?.props?.font
		if (typeof font === 'string' && font !== '' && !known.includes(font)) missing.add(font)
	}
	for (const font of missing) register(font, substituteFor(font), `${font} (missing)`)
	return [...missing]
}
