# Design: UI foundation

## Context

See proposal.md for why this change exists. The current state that shapes the approach:

**Styles today.**
- All UI styling is in `src/styles.css` (237 lines), plus `src/ui/build.css` (24 lines).
- There are 8 colour variables. Sizes are written per selector, mostly 12–14px.
- About 24 inline `style={{}}` spots are spread across `src/ui/` and the drei `<Html>` overlays in `src/render/`.

**Fonts and sound.**
- `font-family` names Nunito, but no font is loaded.
- Every button click plays `click` through one capture-phase listener in `src/audio/useGameAudio.ts`.
- The Kenney interface sounds `confirmation_*`, `back_*`, `toggle_*`, `switch_*`, `open_*` and `close_*` are already in `public/assets/audio/sfx/interface/`.

**Other constraints.**
- Dev tools hang off query params behind `import.meta.env.DEV` (`?assets`, `?scene=lineup` in `src/App.tsx`).
- Dependencies are pinned to exact versions.
- In-world HTML overlays (business cards, blueprints, interact hints, speech bubbles) sit over the 3D scene, so they must stay compact.

## Goals / Non-Goals

**Goals:**
- One source of truth for every visual value, so the later layout pass and change 2 only compose existing pieces.
- Restyle everything without touching layout, behaviour, sim code or tests of the sim.
- Keep the cost of motion near zero: CSS only, with no animation library.

**Non-Goals:**
- No component library or CSS-in-JS. No Tailwind or other CSS framework.
- No theming or dark mode. One palette.
- No change to the 3D scene's look (lighting, models, colour grading).

## Decisions

### 1. Plain CSS custom properties as tokens, in one file

**What.** `src/ui/theme/tokens.css` holds every token as a `:root` variable:
- colour roles, each with face, lip and label
- the type scale, spacing steps and radii
- lip depth and shadows
- motion durations and easings

`styles.css` imports it, and no other file defines raw colours or pixel sizes.

**Why.** The app already uses plain CSS with a few variables. Tokens extend that with no build change. *Alternatives:*
- CSS modules: they don't help with shared tokens.
- A TS theme object with inline styles: this fights the "no inline styles" rule and the hover/active states.
- Tailwind: a new toolchain for a 250-line stylesheet.

**Starting values.** These get tuned in the showcase. Labels must reach 3:1 contrast, the WCAG AA level for large text.

```
surface   paper #fff8ec   paper-2 #f6ead6   line #e8d8bd   ink #3d3128   ink-soft #6d5d50
role      face      lip       label
neutral   #f6ead6   #d9c6a6   ink
go        #3f9e47   #2c7a34   white
danger    #e0604c   #b44434   white
reward    #ffc93c   #d99a12   ink      (white fails on yellow)
info      #3a93d1   #276fa3   white
type      13 / 14 / 16 / 22 / 28 / 56 px    weights 500 body, 600 buttons, 700 headings
space     4 8 12 16 24 32                    radius 10 (small) 14 (button) 22 (panel) 999 (pill)
lip       5px normal, 4px small, 6px big     press: translateY(lip - 1px), lip -> 1px, scaleY .97
motion    fast 120ms  base 200ms  pop 320ms  ease-out + overshoot cubic-bezier(.34,1.56,.64,1)
```

**Contrast test.** A small unit test parses `tokens.css` and checks each role's label against its face. That keeps the contrast requirement from breaking silently when someone tweaks a colour.

### 2. Primitives are CSS classes first, with React only where there is behaviour

**What.** The visual primitives are classes. Variants come from data attributes, so they don't need many modifier classes:
- every `<button>`, with `data-role="go|danger|reward|info|ghost"` (neutral when omitted) and `data-size="sm|lg"` (normal when omitted)
- `.panel` (and `.panel.compact` for world cards)
- `.tabs`
- `.chip`
- `.list-row` (`.row` was already an action-row class on the title and setup screens)
- `button.toggle` with `role="switch"` and `aria-checked`

Plain `<button>` elements get the neutral `.btn` look from a base rule, so nothing renders unstyled during adoption.

React wrappers live in `src/ui/kit/` and exist only where the primitive carries behaviour:
- `Counter` bumps when its value changes.
- `Panel` does pop-in and fade-out with delayed unmount.
- `Tabs` handles keyboard arrows and the toggle sound.

**Why.** Most of the existing JSX already renders `<button className=...>`. Changing a class or attribute is a small, low-risk edit per call site. Wrapping every button in a component would churn every file for no visual gain. *Alternative:* a full `<Button role size>` component everywhere. It's cleaner typing, but it doubles the diff. A `Button` wrapper can still be added later on top of the same classes.

### 3. Pop-and-press via box-shadow lip and transform

**How the lip works.**
- The lip is `box-shadow: 0 var(--lip) 0 var(--role-lip)` plus a soft ambient shadow.
- Hover moves the face up 1px and grows the lip by 1px.
- `:active` moves the face down by `lip - 1px`, shrinks the lip to 1px and applies `scaleY(.97)`.
- Release springs back on the overshoot easing.

**Disabled buttons** drop the lip and ambient shadow, show at 0.5 opacity, and get no transforms. **Focus** uses `:focus-visible` with a 3px info-blue outline offset by 2px.

**Why.** It needs no extra DOM, works on every existing `<button>`, and animates only transform and box-shadow, which keeps it cheap next to the WebGL canvas. *Alternative:* a pseudo-element lip. That needs `position: relative` on every button and fights existing absolutely positioned children (slot keys and counts).

### 4. Reduced motion through the tokens

**How.** Under `@media (prefers-reduced-motion: reduce)`, `tokens.css` sets:
- the overshoot easing to plain `ease-out`
- the pop scale to 1
- the lift, sink and squash distances to 0
- the counter bump to none

Fades keep a short duration.

**Why.** Every motion reads its distance and easing from tokens, so one media block covers everything. No component has to check the preference. *Alternative:* a JS `matchMedia` hook. It's only needed if the game gets a Reduce motion setting later. That setting could then set a `data-reduce-motion` attribute on `<html>` that the same block also matches.

### 5. Sound by button kind via a data attribute

**What.** Buttons may carry `data-sfx="confirm|back|toggle|open|close"`. The existing capture listener reads the attribute from the clicked button and plays that sound, or `click` when there is none.

**Defaults.**
- `data-role="go"` defaults to `confirm`.
- `data-role="danger"` defaults to `back`.
- Tabs and toggles always play `toggle`.

**New `Sfx` keys** in `sounds.ts`, each with a SYNTH fallback like the existing keys:
- `uiConfirm`: confirmation
- `uiBack`: back
- `uiToggle`: toggle and switch
- `uiOpen`: open
- `uiClose`: close

**Keeping the old sounds.**
- The existing `build` and `bump` sounds also use confirmation and back files. They keep their own keys.
- Kept-or-not decisions stay in game code.

**Why.** One listener already exists, and a data attribute keeps sound choice in markup next to the role, with no prop threading. *Alternative:* calling `playSfx` in each `onClick`. That scatters audio calls across UI files, and it's easy to forget.

### 6. Font bundled through an npm package

**What.** Add `@fontsource-variable/fredoka`, pinned, and import it once in `main.tsx`.
- Vite fingerprints and serves the woff2 from the app's own origin.
- The package carries the OFL licence text.
- The font stack is `'Fredoka Variable', 'Fredoka', 'Nunito', system-ui, sans-serif`, with `font-display: swap`.

**Why.** It's a single dependency with no manual file copying and stays offline-safe. *Alternative:* copying the woff2 into `src/assets/fonts/` with a hand-written `@font-face`. That's equally valid. Choose it if adding a dependency is unwanted; the spec is the same either way.

### 7. Showcase at `?ui`, the same pattern as `?assets`

**What.**
- `src/dev/UiShowcase.tsx` is lazy-imported behind `import.meta.env.DEV` in `App.tsx`.
- It renders sections for the palette swatches with contrast numbers, the type scale, every button role × size × state, and the other primitives.
- Forced states (hover, active, focus) use a `data-state` attribute that the CSS also matches. This is for the showcase only, so every state can be seen at once.

**Why.** The project already uses this pattern, and it's excluded from production by the same dead-code check.

### 8. Adoption order: tokens first, then outside in

1. Tokens, font, base element rules (`button`, `input`, headings) and the showcase. This alone re-skins most of the game, because the base `button` rule changes.
2. HUD: top bar, backpack, Build button, notices, tip card, celebrations.
3. Side panels: Notebook with Goals/Guide, jobs board, Town panel, settings, pause menu.
4. Screens: title, setup, town list, credits, map preview.
5. World overlays: business and Manage cards (including recipe workplaces), blueprints, interact hints, resident and visitor bubbles, build tools. These use `.panel.compact` and the small sizes.
6. Sound kinds and counter bump wired in.
7. Old selectors removed and inline styles gone. Running `grep "style={{"` in `src/ui` and `src/render` should find only dynamic positioning values (for example edge-arrow coordinates, bar fill widths) passed as CSS variables, if any.

Each step leaves the game working, so steps 2–5 can go to the `implementer` agent one at a time.

## Risks / Trade-offs

- **[Bigger type makes panels taller]** → Panels get a max height with inner scrolling and a fixed header. Overflow problems get noted for the later layout pass, not fixed by shrinking type.
- **[World overlays cover too much of the town]** → `.panel.compact` uses the 14px floor, 8–12px padding and small buttons. Check in a browser playtest with several business cards open.
- **[Lip shadows and transforms on many elements cost frame time]** → Only transform, opacity and box-shadow change. There are no filters or blurs on overlays. Check frame time on the integrated-GPU target with the jobs board and several cards open.
- **[Data-attribute variants are untyped]** → A small TS helper type for `data-role`/`data-size`/`data-sfx` values in `src/ui/kit/`. The showcase also catches mistakes visually.
- **[Restyle accidentally changes behaviour]** → No handler, key binding or DOM order changes are allowed in adoption tasks. Existing UI-logic tests must stay green. A browser pass covers B, J, 1–8 and Escape.
- **[Conflicts with in-flight branches]** → `new-game-progression`, `connected-paths` and change 2 are built first. Don't start until all three are merged into `main`, then branch `feat/ui-foundation` from that `main`.
- **[Change 2's panels add to the restyle]** → Change 2 builds its new panels on the existing shared classes with no inline styles. Before starting, list its new UI files and add them to the matching adoption step (side panels or world overlays).

## Migration Plan

There is no data or save migration. Ship order: merge `new-game-progression`, `connected-paths` and change 2, then branch, implement steps 1–7, run checks plus a browser playtest and `/code-review`, then archive and merge. Rollback is reverting the merge commit, because nothing outside the UI depends on the change.

## Open Questions

- Exact role colour values and lip depths: tuned in the showcase, within the contrast rule.
- Whether the level badge and coin counter get a text stroke (the classic look on coloured chips). This is a visual tweak during step 2.
