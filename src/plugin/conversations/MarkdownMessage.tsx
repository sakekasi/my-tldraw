import './chat-typography.css'
import hljs from 'highlight.js/lib/common'
import * as React from 'react'
import Markdown, { type Components } from 'react-markdown'
import breaks from 'remark-breaks'
import gfm from 'remark-gfm'
import { Icon } from '../components/atoms/Icon'
import './markdown-message.css'

function Copy({ value, label }: { value: string; label: string }) {
	const [status, setStatus] = React.useState('')
	React.useEffect(() => {
		if (!status) return
		const timer = setTimeout(() => setStatus(''), 1800)
		return () => clearTimeout(timer)
	}, [status])
	async function copy() {
		try {
			await navigator.clipboard.writeText(value)
			setStatus('Copied')
		} catch {
			setStatus('Copy failed')
		}
	}
	return (
		<button type="button" className="md-copy" aria-label={label} onClick={() => void copy()}>
			<Icon
				path={
					status
						? status === 'Copied'
							? 'M4 12l5 5L20 6'
							: 'M6 6l12 12M6 18L18 6'
						: 'M10 8h9q2 0 2 2v9q0 2-2 2h-9q-2 0-2-2v-9q0-2 2-2ZM4 16q-2 0-2-2V5q0-2 2-2h10q2 0 2 2'
				}
			/>
			<span role="status" className="md-copy-status">
				{status}
			</span>
		</button>
	)
}

export function CodeBlock({ code, language = '' }: { code: string; language?: string }) {
	const html = React.useMemo(() => {
		if (!language || !hljs.getLanguage(language) || code.length > 50000) return
		return hljs.highlight(code, { language, ignoreIllegals: true }).value
	}, [language, code])
	return (
		<div className="md-block">
			<div className="md-bar">
				<Icon path="M6 7l-4 5 4 5M18 7l4 5-4 5M14 7l-4 10" />
				<span>{language || 'Plain text'}</span>
				<Copy label="Copy code" value={code} />
			</div>
			<pre tabIndex={0}>
				{html === undefined ? (
					<code>{code}</code>
				) : (
					/* Only highlight.js output, which escapes source text, goes into this element. */
					<code dangerouslySetInnerHTML={{ __html: html }} />
				)}
			</pre>
		</div>
	)
}

const components: Components = {
	pre({ node, children }) {
		const code = node?.children[0]
		if (code?.type !== 'element' || code.tagName !== 'code') return <pre>{children}</pre>
		const language = String(code.properties.className ?? '').match(/language-([^\s,]+)/)?.[1]
		// The Markdown-to-HTML bridge adds one terminal newline to nonempty code.
		const text = code.children
			.map((c) => (c.type === 'text' ? c.value : ''))
			.join('')
			.replace(/\n$/, '')
		return <CodeBlock language={language} code={text} />
	},
	table({ children }) {
		return (
			<div className="md-table">
				<table>{children}</table>
			</div>
		)
	},
	a({ href, children }) {
		return href && /^(https?:\/\/|mailto:)/i.test(href) ? (
			<a href={href} target="_blank" rel="noopener noreferrer">
				{children}
			</a>
		) : (
			<>{children}</>
		)
	},
	img({ alt }) {
		return <>{alt}</>
	},
}
export function MarkdownBody({ body }: { body: string }) {
	return (
		<div className="chat-markdown">
			<Markdown remarkPlugins={[gfm, breaks]} components={components}>
				{body}
			</Markdown>
		</div>
	)
}
export function MarkdownMessage({ body, self = false }: { body: string; self?: boolean }) {
	return (
		<article className="md-message" data-self={self}>
			<MarkdownBody body={body} />
			<Copy value={body} label="Copy message" />
		</article>
	)
}
