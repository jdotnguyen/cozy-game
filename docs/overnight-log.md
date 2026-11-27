# Overnight implementation log: add-single-player-slice

Branch: `feat/single-player-slice`. There is one commit per task group. Newest entries are at the bottom.

## Morning summary

- **44 of 49 tasks are done.** The other 5 wait on you:
  - 2.3: review the proportions in `docs/lineup.png`.
  - 13.1: download the audio packs and choose music.
  - 13.2: the final audio check, after 13.1.
  - 14.1: measure frame rate on your laptop.
  - 14.2: playtest the full slice.
- **Checks:**
  - 120 unit and integration tests pass (`npm test`).
  - `npm run lint` is clean.
  - `npm run build` succeeds, with only the expected large-chunk warning from three.js.
- **The whole loop works end to end.** `src/sim/slice.test.ts` plays a fresh town through commands, with no coins and no Notebook rewards: chop → sawmill → stall → sell → cottage → teach a chopper → craft → request board → fulfil a request → buy land. Every Notebook goal completes.
- **To try it:** `npm run dev`, open http://localhost:5173, click New town, then Start town.
  - Controls: WASD move, E interact, B build, R rotate, 1–8 pick a slot, X drop, N Notebook, Esc pause.
  - Right-drag or WASD pans in build mode.
- **Things worth trying first:**
  - Chop near a townsperson to see "I can do that!".
  - Paint a path, then watch a courier use it.
  - Wait for dusk to see the lamps.
- **Screenshots:** in `docs/` (lineup, world, offer bubble, HUD by day and by night).

## Decisions

- **TypeScript 5.9.3**, not 7.x, because typescript-eslint 8.74 supports only TS below 6.1.
- **Lint rule in `src/sim`** bans `Math.random` and imports of React, three.js and `@react-three/*`.
- **Line endings**: `.gitattributes` enforces LF.

## Progress

### Group 1: Project scaffold. Done.
- 1.1: `npm run dev` serves an R3F canvas (verified in headless Chromium: canvas 1280×720, `three.js r186`). `npm test` runs.
- 1.2: a deliberate violation produced 2 lint errors, and removing it made lint pass.
- 1.3: `.gitignore` and the README with commands.

### Group 2: Asset import and normalisation. Done except 2.3, which needs your review.
- 2.1: `npm run import-assets` copies 132 files (7.7 MB) into `public/assets/<pack>/`. Two runs give identical output. A missing pack fails before anything is touched. **The imported assets are committed** so the repo runs without the Downloads folder.
- 2.2: `src/assets/manifest.ts` holds models and composites, and `palette.ts` holds the colours. Tests check that every path and referenced texture exists.
- 2.3: **for your review.** See `docs/lineup.png` (`npm run dev`, then open `/?scene=lineup`; add `&x=2.5&z=3&vh=4` to zoom in). Chosen scales:
  - Suburban and Commercial ×2.25, Survival ×2.0, Nature ×2.4, characters ×1.6.
  - A one-storey house is about 3 tiles wide and 1.7 tall, and characters are about 1.2 tall (≈⅔ of the house).
  - Trees are about 2.8 tall on a 1-tile footprint.
- 2.4: Nature materials are recoloured from the palette at load. A test checks that every material used has a palette entry.
- 2.5: composites for the sawmill, carpentry bench, market stall and storage shed, plus the crate, request board, bench, birdhouse, fence, lamp (with a point light) and flowerbed.
- **Decision:** with no bench or birdhouse model available, the bench is a small log and the birdhouse is a box on a pole with a mini roof.

### Group 3: Simulation core. Done.
- `src/sim/` modules:
  - `rng.ts`: sfc32, with its state kept in the game state.
  - `types.ts`: the full state, command and event model for the whole slice.
  - `sim.ts`: `createSim` with submit, tick, getState, subscribe and drainEvents.
  - `runner.ts`: the fixed-tick accumulator.
  - `commands.ts` / `systems.ts`: registries that features add to.
  - `newgame.ts`, `world.ts`, `inventory.ts`, `buildings.ts`, `tuning.ts`.
- **Command handlers** validate first and return a rejection reason without changing anything. The rejection reaches the UI as a `rejected` event.
- **Tests:**
  - The simulation runs headless in Node.
  - Commands apply on the next tick.
  - Rejections leave the state byte-identical.
  - A replay gives byte-identical state.
  - 30 and 144 fps give the same state at the same tick.
  - Tuning relationships hold.
- **Decisions:**
  - Rotation is stored as 0..3 quarter turns.
  - Building and blueprint positions are the minimum-corner tile of the rotated footprint.
  - Player positions are floats, in tile units.

### Group 4: World generation and land. Done.
- 4.1: `worldgen.ts` uses seeded value noise (`noise.ts`) to make lakes, one river, sand shores, meadows, forest clusters and rock outcrops.
  - Spawn is at the map centre, with a radius-7 clearing.
  - Trees are topped up until at least 24 can be reached on foot (checked with a search outward from spawn).
  - The river always passes beside the clearing.
  - A 200-seed test across all three sizes passes.
- 4.2: `features/land.ts`.
  - The price is 40 + 30 × purchases so far.
  - Buying requires bordering owned land.
  - Refusals show the price and shortfall.
  - The sandbox option owns everything.
- 4.3: title and setup screens (checked in the browser):
  - Randomize changes the seed and the preview.
  - Retyping a seed reproduces its preview exactly.
  - Character picker, town name, sandbox and hidden-Notebook options.
- 4.4: the ground is one vertex-coloured mesh that dips under a transparent water plane to make soft shores. The owned-land boundary is a dashed outline, and unowned land is slightly darker. Trees, rocks and the cosmetic flowers, tufts and lilies are drawn instanced. Wide view: `docs/world-medium.png`.
- **Decision:** flowers and grass tufts are cosmetic, scattered from a hash of the seed and kept out of the simulation.

### Group 5: Player, camera and input. Done.
- 5.1: screen-relative movement. Tests show W moves toward world (−1, −1), movement stops at the shore, paths are faster, and diagonals are normalised.
- 5.2: `AnimatedCharacter` interpolates between ticks.
  - Clips used: idle, walk, interact-right, sit and emote-yes.
  - Carrying plays the walk or idle legs with the arms from `holding-both`, built by splitting clip tracks, and shows the item in front.
  - Checked in the browser by chopping, picking up and walking with a log.
- 5.3: the orthographic isometric follow camera centres on the interpolated avatar. Wheel zoom is clamped to 7–30 (checked in the browser). The sun's shadow box follows the view and is resized with zoom.
- 5.4:
  - `findInteractTarget` (nearest within reach, preferring what is ahead) feeds both the pulsing highlight ring and the `interact` command.
  - E repeats while held.
  - E with nothing in reach does nothing.
  - 6 tests.
- 5.5: buildings fade while a ray from the player's feet, middle or head toward the camera passes through their bounds. They switch to cloned transparent materials and back.
  - In the browser: clone count 0 → 1 while behind a cottage → 0 after leaving.
  - Screenshot: `.playwright-mcp/fade-behind.png`, not committed.
- **Decisions:**
  - The sun shines from the camera's left (`Lighting.tsx`) so shadows fall beside objects, not behind them.
  - Only buildings fade. Instanced trees don't, because fading single instances would need a custom shader; the highlight ring and the mayor stay visible in forests at normal zoom.
  - Item piles render with the item models.
  - Tree and rock interactions (chop, mine), pick-up, dropping and planting were built here because E needed something to act on. Groups 6 and 8 add their tests.

### Group 6: Inventory. Done.
- 6.1: 8 slots of 99.
  - Stacking tops up existing stacks first, then overflows into free slots.
  - A full backpack leaves the pile in the world with a "Backpack full" notice (a notice, not a rejection).
  - X drops the active stack as a pile you can pick up again.
- 6.2: `features/storage.ts`.
  - On a crate or shed, E deposits the active slot or the last-carried item. With empty hands it opens the panel (via an `openPanel` event).
  - `storageTransfer` moves items in or out, limited by available space. The panel can be used from slightly further than E's reach.
- `construct.ts:makeBuilding` creates finished buildings for blueprints, decorations and tests.
- 11 tests.

### Group 7: Building. Done.
- **Simulation** (`features/building.ts`):
  - `placementProblem` is shared by the preview tint and the command, so the preview and the command always agree. It checks for unowned land, water, occupied tiles and characters in the footprint.
  - **Blueprints:** a blueprint keeps its id when it becomes a building. E delivers everything still needed from the backpack, and partial deliveries are tracked. Cancelling refunds exactly what was delivered, as piles.
  - Construction starts automatically once all materials are in.
  - **Move tool:** free, and keeps contents and rotation.
  - **Decorations** (bench, birdhouse, fence) are placed straight from the backpack and add charm. The Remove brush picks them back up.
  - **Paths and flowerbeds:** painting is all-or-nothing on cost, and removing refunds the cost.
  - Unlocks:
    - The carpentry bench and lamp unlock after the first sawmill.
    - The cottage unlocks after the first sale.
    - The storage shed unlocks after the first cottage.
    - The request board and decorations unlock after the carpentry bench.
  - 11 tests.
- **UI:**
  - B opens the build menu (costs shown, locked items marked) and tools: Move, Paint path, Paint flowerbed, Remove, Buy land.
  - The ghost preview follows the mouse, tints green or red, and shows the reason when invalid.
  - R rotates.
  - Blueprints render as see-through blue with a label listing remaining materials and a Cancel button, then rise during construction.
  - Paths and flowerbeds are instanced.
  - In build mode, WASD or right-drag pans, clamped to owned land plus 4 tiles. Leaving glides back to the player.
  - **Buy land** shows a "Buy land · N coins" button over each area you can buy.
- **Browser-verified:**
  - Placing and rotating a sawmill, and the invalid tint with its reason.
  - Painting a 7-tile path (7 stone spent).
  - Delivering, construction, then the finished sawmill.
  - The pan clamp at the exact bounds, and the glide back.
- **Note:** on Windows, Vite's file watcher sometimes misses a rapid second write and serves a stale module. If you see "X is not defined" after editing, re-save the file or restart `npm run dev`.

### Group 8: Wood production. Done.
- 8.1 (`features/trees.ts`):
  - 3 chops fell a tree into a stump, which drops 3 logs (and a sapling 40% of the time) toward the chopper.
  - Stumps regrow in 180 s, showing as a sapling from halfway.
  - Planted saplings mature in 90 s.
  - E with a sapling selected plants it on free grass in front of you.
  - Rocks give 1 stone every 2 hits and never run out.
  - Trees, stumps and saplings are all drawn instanced, and saplings scale up as they grow.
- 8.2 (`features/production.ts`):
  - Sawmill: 1 log becomes 2 planks plus 1 sawdust every 3 s, holding up to 99 logs.
  - Planks wait in the mill, and production pauses only when plank output is full. Sawdust never blocks.
  - E deposits every log you carry and collects the planks.
- 8.3: carpentry recipes are bench 3 planks / 4 s, birdhouse 4 / 5 s, fence 2 / 2 s. Crafting is one item at a time, and the result goes to the backpack (dropped as a pile if it is full). E on the bench opens the panel, which is built in group 11.
- 9 tests.

### Group 9: Economy and request board. Done.
- 9.1 (`features/economy.ts`):
  - One town coin balance. Prices: log 1, plank 3, stone 1, bench 14, birdhouse 18, fence 9.
  - At the stall, E sells the active slot if it is sellable. Otherwise it sells planks, then logs, then stone. Decorations are never sold unless that slot is selected.
  - Each sale emits a `coins` event for the coin-pop feedback.
  - A staffed stall sells courier-delivered stock one stack per worker action, while the keeper is at the stall.
- 9.2: a request board fills to 3 requests (bench, birdhouse or fence; quantity 1–3; reward 1.6× the plain sell value). Fulfilling pays at once, and the replacement arrives 45 s later. Requests never expire (tested over 3 in-game days).
- 9.3: charm comes from decorations, flowerbeds and lamps. It goes up when placed and down when picked up or removed.
- 8 tests.
- **Performance note:** the simulation runs about 0.37 ms per tick on a medium map in Node, well under the 50 ms tick budget.

### Group 10: Workers. Done.
- 10.1 (`path.ts`):
  - A* on the tile grid, 8 directions, never cutting corners past blocked tiles.
  - Step cost is distance divided by tile speed (paths are 1.6× faster), so workers take a path only when the whole route is quicker.
  - The search is bounded (12k expansions).
  - Workers re-plan when the navigation grid version changes.
  - 6 tests, plus a test of a worker re-routing around a wall of cottages.
- 10.2: a finished cottage brings a named resident with a Mini Characters model and a quirk, walking in from the nearest walkable map edge. If the edge is unreachable they appear at the door. Checked in the browser: Maple walked from the edge to her cottage.
- 10.3 (learning by watching):
  - Each unemployed resident within 9 tiles counts your job actions: felling trees, planting, delivering to blueprints or the sawmill, selling.
  - At the threshold (chopper 3, planter 2, courier 3, stall keeper 2) they offer the job, with a 💡 bubble and a notice.
  - E (or the panel) accepts. Declining resets the count.
  - Learned jobs unlock town-wide, so later residents can be assigned directly.
  - Checked in the browser end to end: offer → accept → Maple chopped and stored 12 logs in the crate. Screenshot: `docs/offer.png`.
- 10.4 (jobs):
  - **Chopper:** works in a painted area and carries logs to the nearest sawmill or crate with room.
  - **Planter:** takes saplings from piles in its area or from a crate, and plants on free grass.
  - **Courier:** moves items along a route from a sawmill, crate or shed to a blueprint, sawmill, crate, shed or stall, carrying only what the destination accepts.
  - **Stall keeper:** stands at its stall, and the stall sells delivered stock.
  - When blocked, a worker waits with a "…" indicator and a reason, and retries every 2 s.
  - Accepting a job applies defaults: an area of radius 7 around you, or the nearest sawmill → crate/stall route.
- 10.5 (quirks):
  - Hummer: ♪ bubble.
  - Waver: waves when you are near and it is idle.
  - Napper: sits for 20 s once a day after lunch.
  - Head carrier: carries items on its head.
  - Output is capped at 140 actions per day, and naps fit inside the slack. A test shows a napper and a hummer deliver exactly the same over a full day.
- **UI:**
  - In-world panels (E or `openPanel`) for residents (accept or decline, assign, paint work area, set route, stop), crates (take or store), the sawmill, the carpentry bench (craft buttons), the request board (Give buttons) and the stall.
  - Work-area painting and route picking have HUD controls.
  - **Fix:** drei's `<Html>` renders in a separate React root and loses context, so `WorldHtml` re-provides the session.
- 12 worker tests. 98 tests in total.

### Group 11: Day/night, Notebook and HUD. Done.
- 11.1 (`sim/time.ts`): the time of day is derived from the tick count, so it needs no saving.
  - An 8-minute day starting at 07:12.
  - Nothing in the rules reads it except the napper's schedule. A test shows identical yields and speeds by day and by night.
  - `Lighting.tsx` blends sun and sky colour, intensity and background through dawn, day, dusk and night.
  - Lamps get a point light plus a glowing bulb, and cottages get a warm window light that fades in at night.
  - N8AO ambient occlusion (half resolution, performance quality) is on by default and can be turned off in the pause menu (saved in localStorage).
  - Screenshots: `docs/hud-day.png`, `docs/hud-night.png`.
- 11.2 (`features/notebook.ts`): 9 ordered goals, from chopping logs to buying land.
  - Completion is tracked from stats continuously, even when hidden or not yet shown. The 4 next unclaimed goals are shown.
  - Rewards are claimed once each (10–20 coins). Hiding the Notebook is a saved setting.
  - 7 tests.
- 11.3 (HUD):
  - Top bar: coins, day and clock with a phase icon, charm.
  - Backpack bar with 8 clickable slots.
  - Collapsible Notebook with a key-help line.
  - Notices fade on their own.
  - Escape pause menu: resume, music and effects volume, Notebook visibility, AO toggle, export, save and quit.
  - Escape closes an open panel first, then leaves a build tool, then pauses.
  - Browser-verified: the tick count stops while paused, and notices disappear on their own.
- **Decision:** the "lit windows" are a warm point light at each cottage's front. The Kenney cottage windows are part of a shared texture and can't be lit separately.

### Group 12: Save and load. Done.
- 12.1 (`game/saves.ts`):
  - Saves are versioned (`formatVersion: 1`) and wrap the whole game state. The time of day comes from the tick count, so it is included automatically.
  - Stored in IndexedDB through idb-keyval, one key per town plus a town index.
  - Autosave every 60 s of game time, when the page is hidden, when it unloads, and on quit.
  - Saving serialises a deep copy.
  - A migration chain (`MIGRATIONS`, empty for v1) runs on load.
- 12.2:
  - The title screen lists towns with day and coins. Each has Continue and a two-step Delete: 🗑, then "Delete forever" or "Keep". No browser `confirm()` dialogs.
  - Export downloads `<Town-Name>.cozytown.json`.
  - Import validates the file (shape, array lengths, version) and always adds a new town. Bad files show a friendly error and change nothing.
- **Tests:** 7 (fake-indexeddb), covering round-trip equality, a loaded town simulating identically, list and delete, export → import, rejecting invalid or newer saves, and the version field.
- **Browser-verified:** reload and continue (coins and backpack restored), export and re-import (two towns), bad import rejected, delete confirmation.

### Group 13: Audio and credits. 13.3 done; 13.1 and 13.2 wait on you.
- 13.1 (**waiting on you**):
  - `src/audio/sounds.ts` has empty `SOUND_FILES` slots (chop, mine, pickup, drop, place, build, coin, deliver, craft, offer, fanfare, bump, click), with suggested Kenney file names in a comment.
  - `npm run import-assets` now also copies the optional Kenney packs into `public/assets/audio/sfx/<pack>/` and adds them to `CREDITS.md`: Impact Sounds (`kenney_impact-sounds`), Interface Sounds (`kenney_interface-sounds`), RPG Audio (`kenney_rpg-audio`) and Music Jingles (`kenney_music-jingles`).
  - Music goes in `public/assets/audio/music/`, with entries in `src/audio/tracks.ts` (title, author, licence, URL, mood). The credits screen lists them automatically.
- 13.2 (**built, final check waits on 13.1**):
  - Howler engine with separate effects and music buses (`src/audio/engine.ts`).
  - Sim events map to sounds, with distance attenuation and burst collapsing.
  - UI clicks play a sound.
  - Music switches between day and night tracks with a crossfade.
  - The volume sliders in the pause menu are saved.
  - Until real files exist, each slot plays a short synthesised blip. In the browser, 5 oscillators fired for chopping and picking up.
  - Unit tests check the mapping and that the two buses are independent.
  - **Left unchecked** because the spec calls for Kenney sounds and looping music, which need your files.
- 13.3: the credits screen shows Kenney (models and sound), music tracks with licences (none yet), and the Go-Go Town inspiration. Checked in the browser.
- Added a favicon.

### Final pass
- At a blueprint you have nothing for, E now names what is missing ("Still needs 4 logs") instead of opening an empty panel.
- Added `src/sim/slice.test.ts`, the end-to-end test of the loop. It doesn't replace your 14.2 playtest; it only proves the unlock chain can't dead-end.
- **Group 14 is left for you, as agreed:**
  - 14.1: frame rate on an integrated-GPU laptop. AO can be turned off in the pause menu.
  - 14.2: the 15–20 minute playtest, with and without the Notebook. Balance numbers are all in `src/sim/tuning.ts`.

**Known limitations:**
- Instanced trees don't fade when they hide the mayor; only buildings do.
- "Lit windows" are a warm light at each cottage's door.
- The bench and birdhouse are assembled from kit pieces.
- Courier routes are edited from the resident's panel, not drawn on the map.

## Blockers / for the user
- **2.3:** review `docs/lineup.png`. To change proportions, edit `PACK_SCALE` and per-model `scale` in `src/assets/manifest.ts`.
- **13.1:** download the Kenney audio packs (Impact Sounds, Interface Sounds, RPG Audio, Music Jingles) into Downloads, choose music tracks, then run `npm run import-assets`. Fill `SOUND_FILES` in `src/audio/sounds.ts` and `MUSIC_TRACKS` in `src/audio/tracks.ts`.
- **13.2:** once the files are in, play the game and check each action's sound and that each volume slider only affects its own bus.
