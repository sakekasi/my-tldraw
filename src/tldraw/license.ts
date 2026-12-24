/** Fallback key from tldraw/obsidian-plugin. */
const UPSTREAM_LICENSE_KEY =
	'tldraw-obsidian-2027-08-12/WyJ3c0I5MmtjViIsWyIqIl0sMjY1LCIyMDI3LTA4LTEyIl0.t2U+VLrPKH3niHhVpjUS8pw/8Gg+BdIgNXlcTgx7gJ+tXoMZs/tGHH0+hQfkH9vPnrhHVZ5uzrjHPRwk+gvveA'

/**
 * Release builds bake in the key from the `TLDRAW_LICENSE_KEY` environment variable, which the
 * release workflows read from a GitHub Actions secret. The gallery and tests don't define it.
 */
const BUILD_LICENSE_KEY =
	typeof PLUGIN_TLDRAW_LICENSE_KEY === 'undefined' ? '' : PLUGIN_TLDRAW_LICENSE_KEY

export const TLDRAW_LICENSE_KEY = BUILD_LICENSE_KEY || UPSTREAM_LICENSE_KEY
