declare global {
	/** From the `TLDRAW_LICENSE_KEY` environment variable at build time; empty when unset. */
	const PLUGIN_TLDRAW_LICENSE_KEY: string
	/**
	 * The current `tldraw` package version as defined in `node_modules`.
	 *
	 * Injected at build time.
	 */
	const TLDRAW_VERSION: string
	/** Source checkout the plugin was built from. Unset in the gallery. */
	const FEEDBACK_REPO_PATH: string | undefined
}

export {}
