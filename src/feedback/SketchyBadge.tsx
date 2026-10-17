import * as React from 'react'

// Prototype: hand-drawn feedback badge variants. Gallery only until one is picked.

export type SketchyVariant = 'crayon' | 'pencil' | 'blob'

const SIZE = 22

// Deterministic PRNG so a badge keeps the same wobble across renders.
function rng(seed: number) {
	let s = seed * 9301 + 49297
	return () => {
		s = (s * 9301 + 49297) % 233280
		return s / 233280
	}
}

// rough.js-style circle: a slightly overshooting loop with radial jitter.
function wobblyCircle(seed: number, r: number, jitter: number) {
	const rand = rng(seed)
	const c = SIZE / 2
	const start = rand() * Math.PI * 2
	const sweep = Math.PI * 2 + 0.35 + rand() * 0.3
	const points = Array.from({ length: 14 }, (_, i) => {
		const a = start + (sweep * i) / 13
		const rr = r + (rand() - 0.5) * jitter
		return [c + Math.cos(a) * rr, c + Math.sin(a) * rr]
	})
	const [first, ...rest] = points
	const segments = rest.map(([x, y], i) => {
		const [px, py] = points[i]
		return `Q ${px.toFixed(2)} ${py.toFixed(2)} ${((px + x) / 2).toFixed(2)} ${((py + y) / 2).toFixed(2)}`
	})
	return `M ${first[0].toFixed(2)} ${first[1].toFixed(2)} ${segments.join(' ')}`
}

export function SketchyFilters() {
	return (
		<svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
			<defs>
				{/* Crayon: wobbly edge + waxy grain that lets the paper show through */}
				<filter id="ptl-sketchy-crayon" x="-20%" y="-20%" width="140%" height="140%">
					<feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="2" seed="3" result="warp" />
					<feDisplacementMap in="SourceGraphic" in2="warp" scale="2.6" result="wobbly" />
					<feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="7" result="grain" />
					<feColorMatrix
						in="grain"
						type="matrix"
						values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.4 1.85"
						result="grainMask"
					/>
					<feComposite in="wobbly" in2="grainMask" operator="in" />
				</filter>
				{/* Pencil: light graphite grain on strokes */}
				<filter id="ptl-sketchy-pencil" x="-20%" y="-20%" width="140%" height="140%">
					<feTurbulence type="fractalNoise" baseFrequency="1.8" numOctaves="1" seed="2" result="grain" />
					<feColorMatrix
						in="grain"
						type="matrix"
						values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.7"
						result="grainMask"
					/>
					<feComposite in="SourceGraphic" in2="grainMask" operator="in" />
				</filter>
			</defs>
		</svg>
	)
}

// Stable per-id seed so each badge wobbles differently but doesn't flicker on re-render.
export function seedFromId(id: string) {
	return Array.from(id).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 100003, 7)
}

export function SketchyBadge({
	variant,
	label,
	seed,
	resolved = false,
	...buttonProps
}: {
	variant: SketchyVariant
	label: string
	seed: number
	resolved?: boolean
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
	return (
		<button
			{...buttonProps}
			className="ptl-sketchy-badge"
			data-variant={variant}
			data-status={resolved ? 'resolved' : 'open'}
		>
			<svg className="ptl-sketchy-badge-art" viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden>
				<SketchyArt variant={variant} seed={seed} />
			</svg>
			<span className="ptl-sketchy-badge-label">{label}</span>
		</button>
	)
}

function SketchyArt({ variant, seed }: { variant: SketchyVariant; seed: number }) {
	if (variant === 'crayon') {
		return (
			<g filter="url(#ptl-sketchy-crayon)">
				<circle cx={SIZE / 2} cy={SIZE / 2} r={9.5} className="ptl-sketchy-fill" />
				<circle cx={SIZE / 2} cy={SIZE / 2} r={9.5} className="ptl-sketchy-ring" strokeWidth={2.2} />
			</g>
		)
	}
	if (variant === 'pencil') {
		return (
			<g filter="url(#ptl-sketchy-pencil)">
				<path d={wobblyCircle(seed, 8.6, 1.2)} className="ptl-sketchy-fill" />
				<path d={wobblyCircle(seed + 11, 9.6, 1.4)} className="ptl-sketchy-ring" strokeWidth={1.5} />
				<path d={wobblyCircle(seed + 23, 9.9, 1.6)} className="ptl-sketchy-ring" strokeWidth={1} opacity={0.7} />
			</g>
		)
	}
	// blob: jittered fill only, solid ring, no filter — cheapest option
	return (
		<g>
			<path d={wobblyCircle(seed, 9.2, 1.8)} className="ptl-sketchy-fill" />
			<path d={wobblyCircle(seed + 5, 9.6, 1.2)} className="ptl-sketchy-ring" strokeWidth={2} />
		</g>
	)
}
