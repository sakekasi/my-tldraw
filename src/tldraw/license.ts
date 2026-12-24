/** The key that came with tldraw/obsidian-plugin. It only covers Obsidian on desktop. */
const UPSTREAM_LICENSE_KEY =
	'tldraw-tldraw-2027-08-12/WyI5N2lFVC1WTiIsWyJeYXBwOi8vb2JzaWRpYW5cXC5tZChbOi9dfCQpIl0sNDEsIjIwMjctMDgtMTIiXQ.00JZlr2ebqjPfAmvg3cAq4yDUX6bYheyzH5w3wdCKA0gtptldg/bvEj0hboLD6rtAXwD/zgOicTHPhlXqmWXRw'

/**
 * Release builds bake in the key from the `TLDRAW_LICENSE_KEY` environment variable, which the
 * release workflows read from a GitHub Actions secret. The gallery and tests don't define it.
 */
const BUILD_LICENSE_KEY =
	typeof PLUGIN_TLDRAW_LICENSE_KEY === 'undefined' ? '' : PLUGIN_TLDRAW_LICENSE_KEY

export const TLDRAW_LICENSE_KEY = BUILD_LICENSE_KEY || UPSTREAM_LICENSE_KEY
