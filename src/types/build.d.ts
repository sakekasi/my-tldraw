declare global {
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
