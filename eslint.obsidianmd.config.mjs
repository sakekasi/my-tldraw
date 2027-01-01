// @ts-check
// Runs the rules from the Obsidian community directory's automated review. It is separate from
// eslint.config.mjs so the two rule sets can be adopted independently: `npm run lint:obsidian`.
import { defineConfig } from 'eslint/config'
import eslintReact from '@eslint-react/eslint-plugin'
import obsidianmd from 'eslint-plugin-obsidianmd'

export default defineConfig([
	...obsidianmd.configs.recommended,
	{
		files: ['**/*.ts', '**/*.tsx'],
		plugins: { '@eslint-react': eslintReact },
		languageOptions: {
			parserOptions: {
				projectService: {
					allowDefaultProject: ['eslint.*.config.mjs'],
				},
				tsconfigRootDir: import.meta.dirname,
			},
		},
		rules: {
			// Keep the React rules referenced by inline directives active in both lint passes.
			'@eslint-react/no-nested-component-definitions': 'error',
			'@eslint-react/static-components': 'error',
			// TypeScript already reports undefined names, including the globals injected at build time.
			'no-undef': 'off',
		},
	},
])
