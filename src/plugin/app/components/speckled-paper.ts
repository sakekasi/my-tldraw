// Speckled True White paper, ported from the design system's `Paper` (which has it from
// sakekasi.com). The base colour and fine tooth are CSS (tldraw-theme-overrides.css); this draws
// the scattered specks and the faint cloudy mottle. The canvas is endless, so unlike the original
// both wrap around at the edges and repeat, at different sizes so the repeats don't line up.

interface Speck {
	/** Relative frequency of this kind among the specks. */
	weight: number
	kind: 'dot' | 'sliver' | 'hair'
	/** Size range in CSS px (diameter, or length for slivers and hairs). */
	size: [number, number]
	colors: string[]
	opacity: [number, number]
}

/** Specks per 100,000 px². */
const DENSITY = 16
const SPECKS: Speck[] = [
	{
		weight: 5,
		kind: 'sliver',
		size: [2, 5],
		colors: ['#5a4c40', '#6e5c4a', '#3f3833', '#7a6450'],
		opacity: [0.45, 0.85],
	},
	{
		weight: 3,
		kind: 'dot',
		size: [0.9, 1.8],
		colors: ['#4b4540', '#5e554c'],
		opacity: [0.45, 0.8],
	},
	{ weight: 1, kind: 'sliver', size: [2, 4], colors: ['#a8803c'], opacity: [0.5, 0.8] },
	{ weight: 1.5, kind: 'hair', size: [5, 12], colors: ['#9b9086'], opacity: [0.2, 0.35] },
]
/** Strength of the cloudy unevenness, 0 to 1. */
const MOTTLE = 0.3

/** Specks are scattered cell by cell, `CELLS` × `CELLS` cells to a tile. */
const CELL = 320
const CELLS = 3
/** Size of the repeating tile of specks, in page units. */
export const SPECKS_TILE = CELL * CELLS

// --- randomness ----------------------------------------------------------------------------------

function hash(x: number, y: number, seed: number) {
	let h = (seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1)) >>> 0
	h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
	h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
	return (h ^ (h >>> 16)) >>> 0
}

function mulberry(seed: number) {
	let a = seed >>> 0
	return () => {
		a = (a + 0x6d2b79f5) >>> 0
		let t = a
		t = Math.imul(t ^ (t >>> 15), t | 1)
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

function poisson(mean: number, rand: () => number) {
	const limit = Math.exp(-mean)
	let k = 0
	let p = 1
	do {
		k++
		p *= rand()
	} while (p > limit)
	return k - 1
}

const f = (n: number) => Math.round(n * 10) / 10
const between = ([lo, hi]: [number, number], rand: () => number, skew = 1) =>
	lo + (hi - lo) * Math.pow(rand(), skew)

// --- specks --------------------------------------------------------------------------------------

/** An irregular closed blob of a few points around (x, y), smoothed through their midpoints. */
function blobPath(x: number, y: number, rx: number, ry: number, rot: number, rand: () => number) {
	const n = 5 + Math.floor(rand() * 4)
	const points = Array.from({ length: n }, (_, i) => {
		const a = (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.6
		// The smoothed outline sits inside these points, so overshoot a little.
		const k = 0.85 + rand() * 0.6
		const [px, py] = [Math.cos(a) * rx * k, Math.sin(a) * ry * k]
		return [
			x + px * Math.cos(rot) - py * Math.sin(rot),
			y + px * Math.sin(rot) + py * Math.cos(rot),
		]
	})
	const mid = (i: number) => {
		const [p, q] = [points[i % n], points[(i + 1) % n]]
		return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
	}
	const curves = Array.from({ length: n }, (_, i) => {
		const [c, m] = [points[(i + 1) % n], mid(i + 1)]
		return `Q${f(c[0])} ${f(c[1])} ${f(m[0])} ${f(m[1])}`
	})
	return `M${f(mid(0)[0])} ${f(mid(0)[1])}${curves.join('')}Z`
}

function speckSvg(s: Speck, x: number, y: number, rand: () => number) {
	const color = s.colors[Math.floor(rand() * s.colors.length)]
	const opacity = Math.round(between(s.opacity, rand) * 100) / 100
	// Small specks are far commoner than big ones.
	const size = between(s.size, rand, 1.5)
	const rot = rand() * Math.PI
	if (s.kind === 'dot') {
		const d = blobPath(x, y, size / 2, (size / 2) * (0.7 + rand() * 0.3), rot, rand)
		return `<path d="${d}" fill="${color}" fill-opacity="${opacity}"/>`
	}
	if (s.kind === 'sliver') {
		const width = Math.max(0.6, size * (0.18 + rand() * 0.16))
		const [dx, dy] = [(Math.cos(rot) * size) / 2, (Math.sin(rot) * size) / 2]
		const bend = ((rand() - 0.5) * size * 0.35 * 2) / size
		return `<path d="M${f(x - dx)} ${f(y - dy)}Q${f(x - dy * bend)} ${f(y + dx * bend)} ${f(x + dx)} ${f(y + dy)}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${f(width)}" stroke-linecap="round" fill="none"/>`
	}
	// A thin, gently curling fibre in three curved steps.
	const { d } = Array.from({ length: 3 }).reduce(
		({ d, px, py, a }: { d: string; px: number; py: number; a: number }) => {
			const turned = a + (rand() - 0.5) * 1.6
			const [cx, cy] = [px + (Math.cos(turned) * size) / 6, py + (Math.sin(turned) * size) / 6]
			const next = turned + (rand() - 0.5) * 1.2
			const [nx, ny] = [cx + (Math.cos(next) * size) / 6, cy + (Math.sin(next) * size) / 6]
			return { d: `${d}Q${f(cx)} ${f(cy)} ${f(nx)} ${f(ny)}`, px: nx, py: ny, a: next }
		},
		{ d: `M${f(x)} ${f(y)}`, px: x, py: y, a: rot * 2 }
	)
	return `<path d="${d}" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${f(0.5 + rand() * 0.4)}" stroke-linecap="round" fill="none"/>`
}

/** Farther than any speck reaches from its centre. */
const SPECK_REACH = 16

/** SVG of one tile of specks. Those crossing an edge are drawn again at the opposite one. */
export function specksSvg(seed = 1) {
	const total = SPECKS.reduce((sum, s) => sum + s.weight, 0)
	const mean = (DENSITY * CELL * CELL) / 100000
	const specks: string[] = []
	for (let i = 0; i < CELLS * CELLS; i++) {
		const [cx, cy] = [i % CELLS, Math.floor(i / CELLS)]
		const rand = mulberry(hash(cx, cy, seed))
		for (let n = poisson(mean, rand); n > 0; n--) {
			const [x, y] = [(cx + rand()) * CELL, (cy + rand()) * CELL]
			let pick = rand() * total
			const kind = SPECKS.find((s) => (pick -= s.weight) < 0) ?? SPECKS[0]
			const speck = speckSvg(kind, x, y, rand)
			for (const dx of wrapOffsets(x)) {
				for (const dy of wrapOffsets(y)) {
					specks.push(dx || dy ? `<g transform="translate(${dx} ${dy})">${speck}</g>` : speck)
				}
			}
		}
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${SPECKS_TILE}" height="${SPECKS_TILE}" viewBox="0 0 ${SPECKS_TILE} ${SPECKS_TILE}">${specks.join('')}</svg>`
}

function wrapOffsets(at: number) {
	if (at < SPECK_REACH) return [0, SPECKS_TILE]
	if (at > SPECKS_TILE - SPECK_REACH) return [0, -SPECKS_TILE]
	return [0]
}

// --- mottle --------------------------------------------------------------------------------------

/** Size of the repeating tile of mottle, in page units. */
export const MOTTLE_TILE = 1280
/** Noise values across the tile, about one per 24 page units. */
const MOTTLE_GRID = 54
/** Pixels across the mottle image; the browser stretches it smooth. */
export const MOTTLE_SIZE = 256
/** A shade only a little darker than the paper, laid on with a high alpha so the clouds don't band. */
const MOTTLE_SHADE = [241, 239, 235]

/**
 * RGBA pixels of one tile of low-frequency cloudiness: seeded value noise softened with a few box
 * blurs that wrap around the edges, then interpolated up so the tile's edges meet without a seam.
 */
export function mottlePixels(seed = 1) {
	const g = MOTTLE_GRID
	const wrap = (n: number) => ((n % g) + g) % g
	const noise = Float32Array.from({ length: g * g }, (_, i) =>
		mulberry(hash(i % g, Math.floor(i / g), seed))()
	)
	const blur = (v: Float32Array) =>
		v.map((_, i) => {
			const [x, y] = [i % g, Math.floor(i / g)]
			let sum = 0
			for (let dy = -2; dy <= 2; dy++)
				for (let dx = -2; dx <= 2; dx++) sum += v[wrap(y + dy) * g + wrap(x + dx)]
			return sum / 25
		})
	const smooth = blur(blur(blur(noise)))

	const pixels = new Uint8ClampedArray(MOTTLE_SIZE * MOTTLE_SIZE * 4)
	for (let i = 0; i < MOTTLE_SIZE * MOTTLE_SIZE; i++) {
		// Pixel centres, in grid steps.
		const x = (((i % MOTTLE_SIZE) + 0.5) / MOTTLE_SIZE) * g
		const y = ((Math.floor(i / MOTTLE_SIZE) + 0.5) / MOTTLE_SIZE) * g
		const [x0, y0] = [Math.floor(x), Math.floor(y)]
		const [fx, fy] = [x - x0, y - y0]
		const at = (gx: number, gy: number) => smooth[wrap(gy) * g + wrap(gx)]
		const v =
			(at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) +
			(at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy
		// Blurred noise clusters around 0.5; stretch it back out.
		const t = Math.max(0, Math.min(1, (v - 0.5) * 6 + 0.5))
		pixels.set([...MOTTLE_SHADE, Math.round(t * MOTTLE * 255)], i * 4)
	}
	return pixels
}

function mottleUrl() {
	const canvas = document.createElement('canvas')
	canvas.width = canvas.height = MOTTLE_SIZE
	const ctx = canvas.getContext('2d')
	if (!ctx) return 'none'
	const image = ctx.createImageData(MOTTLE_SIZE, MOTTLE_SIZE)
	image.data.set(mottlePixels())
	ctx.putImageData(image, 0, 0)
	return `url("${canvas.toDataURL()}")`
}

/** Pixels per page unit in the bitmap of specks: sharp on phones at 100%, a little soft far in. */
const SPECKS_SCALE = 2

/** The specks as a bitmap, since redrawing that many SVG paths at every zoom step is slow. */
async function specksUrl() {
	const image = new Image()
	image.src = `data:image/svg+xml,${encodeURIComponent(specksSvg())}`
	await image.decode()
	const canvas = document.createElement('canvas')
	canvas.width = canvas.height = SPECKS_TILE * SPECKS_SCALE
	const ctx = canvas.getContext('2d')
	if (!ctx) return 'none'
	ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
	return `url("${canvas.toDataURL()}")`
}

let layers: Promise<{ specks: string; mottle: string }> | undefined

/** CSS `url()`s of the specks and mottle tiles, drawn once and shared by every open drawing. */
export function paperLayers() {
	layers ??= specksUrl()
		// Paper without specks still beats none.
		.catch(() => 'none')
		.then((specks) => ({ specks, mottle: mottleUrl() }))
	return layers
}
