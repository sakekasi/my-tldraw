# Canvas conversations

Implementation plan for replacing feedback in the Obsidian tldraw plugin. The first release supports one person writing and replying across their own devices. Each pin opens one continuous conversation.

## First milestone — prove the complete workflow

Open drawing A, pin a question to a shape, send it, expand into the native right sidebar and reply. Switch to drawing B, return to A and reopen the same conversation. Delete the shape and find the entire exchange in Resolved. Restart Obsidian and verify the result persists.

Build this path with plain text before adding rich attachments. Disable the feedback MCP server, agent settings, startup hooks and Claude launcher during the replacement. Test startup and settings changes with an old configuration that enabled MCP. No server should start.

## Interaction contract

- Use a rounded speech bubble for the toolbar and author initials in rounded pins. Click empty canvas to anchor at a page point. Click a shape to store a shape-local point that follows transforms. Restrict placement to the drawing surface. Defer lasso gestures.
- Show open pins by default. Reveal an eye toggle on toolbar hover or keyboard focus and expose an Obsidian hotkey command. Hiding pins leaves inbox access intact.
- Open a quick reply popover beside the pin. Expand into a native Obsidian ItemView docked on the right by default. Share conversation state and drafts across views. Dismissing a popover saves the draft.
- Scope the inbox, search and counts to the active drawing across its pages. Keep the drawing context while the sidebar has focus. Switching drawings saves the draft and switches inboxes. Show an empty state when no drawing is active.
- Show collapsible Open and Resolved sections, newest activity first. Initially expand Open only. Selecting a conversation opens detail and navigates to its page and anchor when available. Back restores the inbox position.
- Derive a title from the first message. Use the attachment name or “Untitled conversation” for an empty text body. Manual renames take precedence. Defer generated titles.
- Deleting an anchor shape removes its pin and automatically resolves the conversation. Keep messages, annotations and files in that drawing’s Resolved section with a “Shape deleted” explanation. Deleting a shape referenced only as an attachment has no effect on conversation status.
- Proposed undo rule — restore the pin and prior open state only when reversing that deletion and no later manual status change exists. Preserve manually resolved status. A temporarily unavailable page during loading or sync is insufficient evidence of deletion. Allow manual reopening without a pin.

## Second milestone — conversation and annotation fidelity

Support Markdown, code blocks, copying, editing, deleting, resolving and reopening. Put a timeline along the left edge of conversation detail. Show a tick per message, preview on hover or focus, jump on activation and indicate reading position.

Select text to reveal a floating reply action. Attach several excerpts from different messages to one draft, each with its own comment. Allow individual removal before sending. On send, show a small marker at each source passage. Hover or focus to preview the contextual comment. Navigate both ways between the source and reply. Give each annotation a stable ID so future agent responses can cite individual annotations inline.

Proposed edit rule — retain the original quote. Reposition markers only when the source passage can be identified reliably. If removed or ambiguous, show the saved quote with a source-changed indicator. Test repeated phrases, emoji, Markdown and edits before the selected passage.

Compare the timeline, selection action, marker previews, composer and sent replies with user-supplied Codex macOS screenshots before visual sign-off.

## Third milestone — attachments

Accept paste, drag and drop, and file selection from the composer. Preview and remove staged files, expand sent images and open files. Offer “Attach current selection” for one or more shapes. Capture a thumbnail, shape data and live references. Navigate to surviving shapes and retain the historical preview after deletion. Test mixed sends with excerpts, files and shapes, including a missing file on another device.

## Proposed persistence model

Use a storage interface backed initially by versioned JSON per conversation and separate attachment files in a regular vault folder hidden from the file explorer by the plugin. Keep drafts local per drawing and conversation. Defer SQLite unless a rebuildable search index becomes useful.

| Record | Fields to preserve |
| --- | --- |
| Conversation | Stable ID, schema version, drawing identity and path, page, anchor, title override, status, resolution reason, timestamps |
| Message | ID, author ID and initials, body, creation and edit times, attachment and annotation IDs |
| Annotation | ID, source message and revision, text range, original quote, surrounding context, comment, reply message ID |
| Attachment | ID, kind, vault path, display name, media type, preview, optional shape references and snapshot |
| Draft | Text, pending annotations and staged attachment references |

Validate drawing identity across rename, move and duplicate. Verify Obsidian Sync file-type settings, size limits and folder inclusion on two devices. Test concurrent offline replies and interrupted writes. Merge distinct message IDs when both versions are available. Preserve conflicting versions for recovery. If Sync overwrites concurrent edits before the plugin can reconcile them, use separate immutable message files before shipping.

## Migration and release checks

1. Inventory legacy records and back up the original store before writing. Map legacy IDs deterministically so retries cannot duplicate imports.
2. Convert each comment to a conversation with its original text, timestamp, status, resolution note and available snapshots. Preserve old multi-shape regions as historical anchors. Keep sensitive diagnostic data in the original backup pending a review of what would sync.
3. Keep records without an identifiable drawing in a separate recovery archive. Report their count and location during migration. Never assign them to the currently open drawing by default.
4. Compare counts, IDs, attachment availability and statuses. Repeat migration and simulate an interruption. Keep the original data available for rollback.
5. Test two open drawings, sidebar focus changes, page navigation, draft recovery, deletion and undo, manual resolution, title overrides, migration and disabled MCP startup.

After the human workflow is stable, rebuild agent participation around a provider-independent interface with per-annotation citations. AI titles and lasso selection remain future work.
