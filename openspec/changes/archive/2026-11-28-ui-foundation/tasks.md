# Tasks

Tasks marked **[UI]** are scoped slices for the Sonnet `implementer` agent. The rest are done in the main session. Don't start until `new-game-progression`, `connected-paths` and change 2 are all merged into `main`. Branch `feat/ui-foundation` from that `main`.

**Rules for every adoption task (groups 3–6):**
- Change only styling: classes, data attributes and CSS.
- Don't change handlers, key bindings, DOM order or text.
- `npm run typecheck`, `npm run lint` and `npm test` must stay green.

## 0. Catch up with change 2

- [x] 0.1 List the UI files and panels that `connected-paths` and change 2 added or changed in `src/ui/` and `src/render/`. Add each one to the matching task in groups 3–6, and update design decision 8's adoption list. Verify that every `.tsx` file in `src/ui/`, and every `<Html>` overlay in `src/render/`, is covered by a task.

## 1. Tokens, font and base elements

- [x] 1.1 Add `@fontsource-variable/fredoka` (exact pin) and import it once in `src/main.tsx`. Set the font stack from design decision 6. Verify in a dev build:
  - the Network tab shows the woff2 served from the app's origin, with no third-party font request
  - the title text renders in Fredoka
- [x] 1.2 Create `src/ui/theme/tokens.css` with every token in design decision 1, including the `prefers-reduced-motion` block from decision 4, and import it at the top of `styles.css`. Add `src/ui/theme/tokens.test.ts`, which parses the file and checks that each button role's label against its face is at least 3:1. Verify the test passes and fails if a label colour is set to its face colour.
- [x] 1.3 Rewrite the base element rules in `styles.css` (`html/body`, headings, `button`, `input`, `.card`, `.screen`) to use only tokens:
  - 16px body
  - the button lip, hover lift, press sink and squash, and disabled look (decision 3)
  - `:focus-visible` ring
  - `.btn` with `data-role` and `data-size`

  Verify by eye on the title screen that buttons show a lip, sink when pressed and show a focus ring on Tab.
- [x] 1.4 Add `src/ui/kit/` with the TS value types for `data-role`, `data-size` and `data-sfx`, and the classes `.panel`, `.panel.compact`, `.tabs`, `.chip`, `.row`, `.toggle` and `.counter`, including the max height and inner scroll on panels. Verify `npm run typecheck` passes.

## 2. Behaviour primitives, sounds and showcase

- [x] 2.1 Add the `Counter`, `Panel` and `Tabs` components in `src/ui/kit/` (decision 2):
  - `Counter` bumps when its value changes.
  - `Panel` pops in and fades out with delayed unmount.
  - `Tabs` moves between tabs with the arrow keys.

  Verify with unit tests that `Panel` stays mounted through its exit fade and then unmounts, and that `Counter` adds its bump class only when the value changes.
- [x] 2.2 Add the `uiConfirm`, `uiBack`, `uiToggle`, `uiOpen` and `uiClose` sounds to `src/audio/sounds.ts`, with SYNTH fallbacks (decision 5). Make the click listener in `useGameAudio.ts` pick a sound from `data-sfx`, then from the `data-role` default, then fall back to `click`. Verify with an updated `sounds.test.ts` that every new key has existing files and a SYNTH entry, and with a unit test of the sound-picking function covering the art-and-audio scenarios "Confirm and cancel sound different", "Opening and closing a panel" and "Ordinary button".
- [x] 2.3 **[UI]** Build `src/dev/UiShowcase.tsx` at `?ui`, lazy and behind `import.meta.env.DEV` like `?assets` (decision 7). It shows:
  - palette swatches with contrast ratios
  - the type scale
  - every button role × size × state, using forced `data-state`
  - every primitive

  Verify that opening `/?ui` in dev shows all sections, and that `npm run build` followed by a grep of `dist/` finds no showcase code (ui-style scenario "Production build").

## 3. HUD adoption

- [x] 3.1 **[UI]** In `Hud.tsx` (`TopBar`, `BuildButton`, `BackpackBar`, `Notices`), `GameView.tsx` and `StaffBadge.tsx`, restyle the top bar (coins as a `Counter` with bump, the level badge as a chip, the clock), the backpack slots (13px keys and counts are allowed), the Build button and its pulse, the Jobs button, and notices. Verify in the browser that coins bump on a sale, slots still select with 1–8 and B toggles build mode.
- [x] 3.2 **[UI]** Restyle the tip card, the welcome card and the celebrations (`TipCard.tsx`, `Celebrations.tsx`, `EdgeArrows.tsx`):
  - Got it uses the go role and the More link the info role.
  - Claim buttons use the reward role.
  - Inline styles become classes or CSS variables.

  Verify in the browser that a fresh town shows the welcome card with the new look, and that it pops in.

## 4. Side panels adoption

- [x] 4.1 **[UI]** Restyle these onto `Panel`, `.list-row` and the small buttons:
  - the Notebook (`NotebookPanel` and `Guide` in `Hud.tsx`, Goals/Guide via `Tabs`)
  - the Town panel (`TownPanel.tsx`, including change 2's "Visitors today" line)
  - the jobs board (`JobsBoard.tsx`)
  - the pause menu (`PauseMenu` in `Hud.tsx`)

  Also:
  - Remove the dashed row lines in favour of spacing.
  - Tabs play the toggle sound.
  - Opening and closing panels plays the open and close sounds.

  Verify in the browser that the ui-style scenarios "Panel row text", "List without rule lines", "Tall panel" and "Opening a panel" hold, and that J and Escape behave as before.
- [x] 4.2 **[UI]** Restyle the Settings page (`SettingsPage.tsx`), with its tabs and toggles, onto the primitives, and remove its 5 inline styles. This includes the town-setting rows that change 2 shows only when their `requires` ability is unlocked. Verify in the browser that every setting still changes, that a `requires` row appears once its ability is unlocked, and that "Tabs look alike" holds against the Notebook.

## 5. Screens adoption

- [x] 5.1 **[UI]** Restyle the title, setup, town list, map preview and credits screens. Main actions use big buttons: new town uses the go role, and delete town uses the danger role. Add Fredoka with its SIL OFL to the credits screen and to `public/assets/CREDITS.md`. Verify in the browser that the ui-style scenario "Title screen actions" and the art-and-audio scenario "Font credited" hold, and that a new town can still be set up and started.

## 6. World overlays adoption

- [x] 6.1 **[UI]** Restyle the drei `<Html>` overlays onto `.panel.compact`, with the 14px floor and small buttons, and remove their inline styles (except dynamic positions passed as CSS variables):
  - business and Manage cards (`Panels.tsx`, including change 2's `RecipeDetails`, through the `WorldHtml.tsx` wrapper)
  - blueprints (`Blueprints.tsx`)
  - interact hints (`WorldHints.tsx`)
  - speech bubbles (`Residents.tsx`)
  - visitor mood bubbles and bags (`Visitors.tsx`, from change 2)
  - build tool labels (`BuildTools.tsx`)

  Verify in the browser that the ui-style scenario "World card matches HUD panel" holds, and that with three business cards open the town stays visible around them.
- [x] 6.2 Restyle the build menu, moving `src/ui/build.css` onto tokens:
  - Entries you can't afford use the disabled look.
  - Locked entries say what unlocks them, as before. The note text comes from `menuEntry` in `buildModel.ts` and stays unchanged; only its styling changes.
  - The tracked-goal mark uses the info role.

  Verify in the browser that the ui-style scenario "Disabled button" holds, and that the existing build-menu tests pass.

## 7. Cleanup and integration checks

- [x] 7.1 Remove the selectors in `styles.css` that nothing uses any more, along with any raw colour or pixel value outside `tokens.css`. Verify that a grep for `#[0-9a-f]{3,6}` in `src/styles.css` and `src/ui/*.css` finds nothing, and that a grep for `style={{` in `src/ui` and `src/render` finds only dynamic CSS-variable positioning.
- [x] 7.2 Browser playtest across the whole game. Verify:
  - every screen, HUD element and overlay uses the new look
  - with the OS reduced-motion preference on, the ui-style scenario "Reduced motion preferred" holds
  - B, J, 1–8 and Escape work
  - frame rate with the jobs board and several cards open is unchanged on the integrated-GPU target (art-and-audio "Integrated-GPU frame rate")
- [x] 7.3 Run `openspec validate ui-foundation --strict`, `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, and verify all pass.

## Workflow follow-up

- Run `/code-review` on the branch and fix the real findings.
- Commit, archive the change (syncing `ui-style` and the `art-and-audio` delta into `openspec/specs/`) and merge into `main`.
