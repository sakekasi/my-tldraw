import { Text, Toggle } from '@obsidian-plugin-toolkit/react/components'
import { Group, Setting } from '@obsidian-plugin-toolkit/react/components/setting/group'
import React, { useCallback } from 'react'
import useSettingsManager from 'src/plugin/app/hooks/useSettingsManager'
import useUserPluginSettings from 'src/plugin/app/hooks/useUserPluginSettings'
import { FEEDBACK_DEFAULTS, TldrawPluginSettings } from 'src/plugin/settings/settings-types'

type FeedbackSettings = NonNullable<TldrawPluginSettings['feedback']>

export default function FeedbackSettings() {
	const manager = useSettingsManager()
	const settings = useUserPluginSettings(manager)
	const feedback = { ...FEEDBACK_DEFAULTS, ...settings.feedback }

	const update = useCallback(
		async (patch: FeedbackSettings) => {
			manager.settings.feedback = { ...manager.settings.feedback, ...patch }
			await manager.updateSettings(manager.settings)
		},
		[manager]
	)

	const onPortChanged = useCallback(
		async (value: string) => {
			const port = Number.parseInt(value, 10)
			if (!Number.isInteger(port) || port < 1024 || port > 65535) return
			await update({ port })
		},
		[update]
	)

	return (
		<Group heading="Feedback for Claude Code">
			<Setting
				slots={{
					name: 'Enable feedback',
					desc: (
						<>
							Adds a comment tool to the toolbar. Circle anything in Obsidian, write what should
							change, and the comment is saved with screenshots, editor state and console output.
							Claude Code reads comments through a local MCP server. Reopen tldraw views after
							turning this on. Desktop only.
						</>
					),
					control: <Toggle value={feedback.enabled} onChange={(enabled) => update({ enabled })} />,
				}}
			/>
			<Setting
				slots={{
					name: 'MCP server port',
					desc: (
						<>
							Listens on 127.0.0.1 only. Connect Claude Code with:
							<code className="ptl-default-code">
								claude mcp add --transport http tldraw-feedback http://127.0.0.1:{feedback.port}/mcp
							</code>
						</>
					),
					control: <Text value={String(feedback.port)} onChange={onPortChanged} />,
				}}
			/>
			<Setting
				slots={{
					name: 'Comment log folder',
					desc: (
						<>
							Absolute path where comments.jsonl and each comment&apos;s screenshots and snapshots
							are written, e.g. a <code>.tldraw-feedback</code> folder in the plugin&apos;s
							repository. Leave empty to use a <code>feedback</code> folder inside the plugin
							folder.
						</>
					),
					control: (
						<Text
							value={feedback.logDir}
							placeholder="/path/to/repo/.tldraw-feedback"
							onChange={(logDir) => update({ logDir: logDir.trim() })}
						/>
					),
				}}
			/>
		</Group>
	)
}
