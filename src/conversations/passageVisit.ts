import * as React from 'react'

export const visitDuration = 1800

// Each visit gets a fresh animation, even for repeated clicks on the same quote.
export function usePassageVisit<T>() {
	const [visit, setVisit] = React.useState<{ item: T; key: number } | null>(null)
	const sequence = React.useRef(0)
	React.useEffect(() => {
		if (!visit) return
		const timer = setTimeout(() => setVisit(null), visitDuration)
		return () => clearTimeout(timer)
	}, [visit])
	return {
		source: visit?.item,
		visitKey: visit?.key,
		show: (item: T | null) => setVisit(item === null ? null : { item, key: ++sequence.current }),
	}
}
