- when I ask you to commit, make sure you only commit changes I told you to make in the chat
- whenever you are asked to plan, make sure to ask extensive clarifying questions to resolve ambiguities and present multiple options from the design space before writing the plan.

## reference repositories

Refer to these repositories for useful patterns and examples of implementation.

- `../obsidian-excalidraw-plugin` - excalidraw integration into obsidian

## Building

`pnpm build` writes the production plugin to `dist/production/`; `pnpm test:unit` runs vitest; `pnpm e2e` runs the WebdriverIO specs in `test/specs` against `test/vaults/default`.

## Seeing the plugin run (headless Obsidian)

`devtools/obsidian.mjs` drives a real Obsidian with this plugin loaded, with no screen needed. Use it to check UI changes before calling them done. `devtools/setup.sh` installs everything; it runs automatically at session start (`.claude/settings.json`), or run it by hand.

```sh
node devtools/obsidian.mjs start            # build, then open a fresh copy of dev-vault/ (add --mobile for phone UI)
node devtools/obsidian.mjs open "Note.md"   # open a note from dev-vault/
node devtools/obsidian.mjs commands         # list this plugin's command ids
node devtools/obsidian.mjs cmd <id>         # run a command
node devtools/obsidian.mjs click ".selector" | type "text" | press Mod+P
node devtools/obsidian.mjs eval "app.workspace.getActiveFile()?.path"   # JS in Obsidian's window
node devtools/obsidian.mjs shot /tmp/x.png [--selector .css]           # screenshot, then Read it
node devtools/obsidian.mjs reload           # rebuild and re-enable the plugin after code changes
node devtools/obsidian.mjs mobile [off]     # phone-sized window with Obsidian's mobile UI
node devtools/obsidian.mjs logs             # console output (errors from the plugin show up here)
node devtools/obsidian.mjs stop
```

- `dev-vault/` is the committed sample vault. `start` works on a temp copy, so edits in Obsidian never touch it. When a feature needs example notes, add them to `dev-vault/` (nothing personal: the repo is public).
- `devtools/config.json` sets the build command, vault, Obsidian version and the note opened at start.
- `devtools/Dockerfile` builds the same environment as a container: `docker build -t obsidian-plugin-dev devtools && docker run --rm -it -v "$PWD":/workspace obsidian-plugin-dev`.
- Every push to `main` publishes a `X.Y.Z-dev.N` GitHub release (`.github/workflows/dev-release.yml`) that the BRAT plugin installs on phones.
- tldraw loads fonts, icons and translations from `cdn.tldraw.com`. If that host is blocked, drawings still render but the toolbar icons are blank, and `logs` shows `NetworkError`s.

## Fonts

Equity and Concourse are licensed fonts that must not be published, so never commit them here. The plugin loads them from `tldraw/assets/fonts/` (the assets folder setting) in the vault (`src/plugin/vault-fonts.ts`), named `<Family>-<weight>[-Italic].woff2`; `ConcourseC-800.woff2` becomes the font style `concourse-caps-800`.

# Gallery design

Use the gallery for test-driven UI development. Work from the smallest independently reviewable components up to the complete interface.

1. Outline the component hierarchy and identify existing components to reuse. Agree with the user on which component to review first.
2. Define gallery examples for its expected states, interactions and edge cases before implementing it. Render the real component in isolation.
3. Verify those examples, share the gallery for review and iterate on feedback. Get the user's sign-off before building the next layer on top of it.
4. Repeat for each composite component and finally the complete interaction. Keep the lower-level examples as regression tests.

- Whenever an update affects components with their own galleries, add or update isolated gallery examples and automated unit tests for each affected component. Cover the changed states and interactions, run the tests and verify each gallery independently, even when the request starts with the combined interface.
- Default to one interactive preview per component gallery, followed by separate, non-interactive examples covering a range of representative states.
- in addition to examples of the complete component, include examples of key subcomponents as well. for example:
  - when showing pins on a canvas, show examples of the pins in the canvas and also pins by themselves
  - when showing a complete chat interface with a timeline on the side, also include separate examples with just the timeline
- when given reference screenshots, include them in a third column to the right of the component itself for easy comparison and review
- Show the examples together on the page so they can be compared without switching a dropdown.
- For state-driven components, show the raw model JSON on the left and the rendered UI on the right. Keep the interactive preview's JSON in sync with its state. Stack the pair on narrow screens.
