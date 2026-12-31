import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import { Button } from '../components/atoms/Button'
import '../../styles/conversations.css'
import './annotated-conversation.css'
import { preview } from './conversationExamples'
import { RenderedPanel, StatePanel } from './GalleryPanels'
import { Detail } from './Sidebar'
export const title = 'Annotated conversation'
export default function AnnotatedConversationGallery() {
	const [reset, restart] = React.useState(0)
	return (
		<GallerySection
			title="Interactive conversation"
			description="Select text in any message. Press Enter to attach a quote with an optional comment. Hover a draft card to detach it with ×. Click a draft card to edit it or a sent card to briefly highlight its source. Replies stay in this example."
		>
			<Button onClick={() => restart(reset + 1)}>Reset conversation</Button>
			<Conversation key={reset} />
		</GallerySection>
	)
}
function Conversation() {
	const [session] = React.useState(() => preview('context'))
	const model = React.useSyncExternalStore(session.subscribe, session.snapshot)
	return (
		<div className="cc-example-pair contextual-demo">
			<StatePanel live state={model} />
			<RenderedPanel className="cc-panel">
				<Detail state={session} t={model.conversations.context} />
			</RenderedPanel>
		</div>
	)
}
