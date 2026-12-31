import * as React from 'react'
import { GallerySection } from '../../../gallery/registry'
import '../components/atoms/text-input.css'
import '../../styles/conversations.css'
import { examples, preview } from './conversationExamples'
import './gallery.css'
import { RenderedPanel, StatePanel } from './GalleryPanels'
import { Sidebar } from './Sidebar'

export const title = 'Canvas conversations'
function Example({ id, label }: { id: string; label: string }) {
	const live = id === 'live'
	const [session, setSession] = React.useState(() => preview(id))
	const model = React.useSyncExternalStore(session.subscribe, session.snapshot)
	return (
		<GallerySection
			title={label}
			description={
				live
					? 'Open the failed deliveries thread and click a sent quote to see the passage briefly highlighted. The JSON updates as you go. The examples below are fixed snapshots.'
					: undefined
			}
		>
			<div className="cc-example">
				<div className="cc-example-context">
					<span>
						Example drawing ·<span className="cc-filename">{model.drawing.vaultPath}</span>
					</span>
					{live && <button onClick={() => setSession(preview(id))}>Reset example</button>}
				</div>
				<div className="cc-example-pair">
					<StatePanel state={model} live={live} label={label} />
					<RenderedPanel>
						<fieldset
							disabled={!live}
							aria-label={label}
							ref={(el) => {
								if (el) el.inert = id === 'empty'
							}}
						>
							<Sidebar state={session} />
						</fieldset>
					</RenderedPanel>
				</div>
			</div>
		</GallerySection>
	)
}
export default function CanvasConversationsGallery() {
	return (
		<>
			<Example id="live" label="Interactive inbox" />
			{examples.map(([id, label]) => (
				<Example key={id} id={id} label={label} />
			))}
			<Example id="empty" label="Empty inbox" />
		</>
	)
}
