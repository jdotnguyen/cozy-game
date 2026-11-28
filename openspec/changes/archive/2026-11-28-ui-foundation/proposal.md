# Proposal: UI foundation

## Why

The interface looks flat and cramped. Most text is 12–14px, buttons are thin, and the named font (Nunito) is never loaded, so players see a system fallback. The game should feel friendly and toy-like, like a Nintendo game UI: big rounded type, plenty of space, and buttons that pop. A real layout pass comes later. First the game needs one shared visual language that every screen, including the panels change 2 adds, uses.

## What Changes

- **Design tokens.** One set of CSS variables for colour roles, the type scale, spacing steps, corner radii, shadows and button lips, and motion timings. Every UI style uses these values; none are written inline.
- **Bundled font.** Fredoka, a variable font covering weights 300–700, is shipped with the game (no web font service) and used for all UI text.
- **Warm cozy palette with pop.**
  - Cream paper surfaces and warm brown ink stay.
  - Buttons get saturated role colours: green to go or confirm, coral to cancel or for danger, sun for coins and rewards, sky for info and tabs. Plain buttons stay neutral paper.
  - Each role has a darker "lip" shade.
- **Bigger type.**
  - Sizes are 13px for key hints and counts, 14px as the floor for readable text, 16px for body text, 22px for headings, 28px for titles and 56px for the logo.
  - Buttons come in three heights: 36, 44 and 56px.
  - Spacing uses fixed steps of 4, 8, 12, 16, 24 and 32px.
- **Buttons that pop.**
  - A solid lip under each button, which it sinks into when pressed, with a little squash.
  - A lift on hover.
  - A clear disabled look.
- **Bouncy motion.**
  - Panels and cards pop in with a small overshoot.
  - Numbers such as coins bump when they change.
  - When the OS asks for reduced motion, these become plain fades with no overshoot, squash or bump.
- **Sound per button kind.** Confirm, back or cancel, toggle, opening a panel and closing a panel each play their own Kenney interface sound. Other buttons keep the current click.
- **UI primitives.** Shared building blocks:
  - button
  - panel/card
  - tab bar
  - chip/badge
  - counter
  - list row
  - toggle
- **Showcase.** A development-only page at `?ui` shows every primitive in every state, like the existing `?assets` browser. It is left out of production builds.
- **Adoption.** Every current screen and HUD element is restyled onto the tokens and primitives, with layout unchanged. This includes the panels that `connected-paths` and change 2 add. Inline `style={{}}` styling in the UI is removed.
- **Not in this change:**
  - re-laying out the HUD or panels
  - replacing emoji with drawn icons
  - a UI scale setting
  - a Reduce motion setting

  Panels will grow about 25–35% taller from the bigger type. Some may scroll until the later layout pass.

## Capabilities

### New Capabilities
- `ui-style`: the game's shared visual language for its 2D interface: font, palette roles, type scale and readable-size floor, spacing, button look and feedback, motion and reduced motion, button-kind sounds, the shared primitives and the development showcase.

### Modified Capabilities
- `art-and-audio`: the Sound requirement changes from one UI click to sounds per button kind. The Credits requirement adds the bundled font and its licence.

## Impact

- **Styles:**
  - `src/styles.css` is rewritten around the tokens.
  - `src/ui/build.css` moves onto them too.
  - The dev-only `src/dev/assetBrowser.css` may stay as it is.
- **Assets:** Fredoka font files under `public/` (or bundled through Vite), and the OFL licence text. `CREDITS.md` and the credits screen list the font.
- **UI components:** every file in `src/ui/`, plus the HTML overlays in `src/render/`:
  - `Panels.tsx`
  - `Residents.tsx`
  - `WorldHints.tsx`
  - `BuildTools.tsx`

  These lose their inline styles and use the primitives.
- **Audio:**
  - `src/audio/sounds.ts` gains the new interface sound keys.
  - `src/audio/useGameAudio.ts` picks a sound from the button's kind instead of always playing `click`.
- **App:** `src/App.tsx` adds the dev-only `?ui` route.
- **No sim or save changes.** Game rules, the save format and tests of the simulation are untouched.
- **Sequencing:** the work branches from `main` after `new-game-progression`, `connected-paths` and change 2 have all merged. It touches nearly every UI file, so it must not run alongside them.
