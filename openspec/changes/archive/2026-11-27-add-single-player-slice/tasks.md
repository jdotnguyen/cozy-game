# Tasks

## 1. Project scaffold

- [x] 1.1 Scaffold Vite + React 19 + TypeScript (strict) at the repo root. Pin `three@0.186`, `@react-three/fiber@9.8`, `@react-three/drei@10.7`, `@react-three/postprocessing`, `idb-keyval`, `howler` and `vitest`. Verify: `npm run dev` serves a blank R3F canvas and `npm test` runs.
- [x] 1.2 Add an ESLint rule that bans `Math.random`, and imports of `react`, `three` and `@react-three/*`, inside `src/sim/**`. Verify: `npm run lint` fails on a deliberate violation and passes once it is removed.
- [x] 1.3 Add `.gitignore` entries for `node_modules` and build output, and a README section with the run, test and lint commands. Verify: following the README on a fresh clone starts the dev server.

## 2. Asset import and normalisation

- [x] 2.1 Write `scripts/import-assets.mjs`. It copies allowlisted GLBs, keeping each pack's `Textures/` folder beside them, from the Downloads packs into `public/assets/<pack>/`. The packs are Suburban, Commercial, Survival, Nature (its "GLTF format" folder) and Mini Characters. Then write `public/assets/CREDITS.md`. Verify: running the script twice produces the same file list, and a missing source pack gives a clear error.
- [x] 2.2 Create `src/assets/manifest.ts` (object id → GLB path, pack, scale, footprint, yaw offset, palette remap) and `src/assets/palette.ts`. Verify: a unit test checks that every manifest path exists under `public/assets/`.
- [x] 2.3 Build a dev-only lineup scene (`?scene=lineup`) showing a character, a suburban house, a Survival tree, a crate, a Nature flower and a 1×1 tile grid. Tune the scale factors until characters stand about ⅔ of a one-storey house and footprints fill their tiles. Verify: a screenshot of the lineup is saved to `docs/lineup.png` and reviewed with the user. _(Scales chosen and docs/lineup.png saved overnight; user signed off 2026-11-27.)_
- [x] 2.4 Implement Nature Kit material recolouring at load time from `palette.ts`. Verify: the lineup scene shows the recoloured flower, and a unit test checks that every Nature material name used has a palette entry.
- [x] 2.5 Define the assembled sawmill, carpentry bench, market stall and storage shed as lists of pieces in the manifest. Verify: each renders as one group in the lineup scene at village scale.

## 3. Simulation core

- [x] 3.1 Implement the seeded random generator (state stored in game state), the state types (entity maps, tile grid, players keyed by id) and `createSim`/`submit`/`tick`/`getState`/`subscribe` with a 20 Hz fixed tick. Verify: Vitest runs the simulation headlessly in Node.
- [x] 3.2 Implement command validation with rejection reasons. Verify: a test shows that an invalid command leaves state byte-identical and returns a reason.
- [x] 3.3 Add a replay determinism test: same seed plus the same command log, run twice, gives identical serialised state. Also test that frame rate does not change outcomes: tick count, not frame count, drives timers. Verify: both tests pass.
- [x] 3.4 Create `src/sim/tuning.ts` with every balance number. Verify: relationship tests pass (planks earn more per log than raw logs, decorations earn more than their planks, saplings grow faster than stumps regrow).

## 4. World generation and land

- [x] 4.1 Implement seeded map generation: value-noise water, forest and rock fields, a river walk, the forced spawn clearing and the guaranteed tree ring. Sizes are small 64², medium 96² and large 128². Verify: tests show that the same seed gives an identical map, every map has water, forests and rocks, and spawn is clear with at least the minimum number of reachable trees, across 200 random seeds.
- [x] 4.2 Implement land areas (16×16 tiles), the 2×2 starting claim, the buy-adjacent-area command with prices, and the everything-unlocked setting. Verify: tests cover a successful purchase, a refusal for lack of coins, a refusal for a non-adjacent area, and sandbox ownership.
- [x] 4.3 Build the title screen and new-town setup screen: size picker (medium default), 2D canvas preview, Randomize, editable seed, character picker, Notebook-hidden and everything-unlocked options. Verify: in the browser, Randomize changes both the seed and the preview, and typing a seed reproduces its preview.
- [x] 4.4 Render the generated ground mesh with blended tile colours, the water plane with a shoreline band, and the owned-land boundary outline. Verify: a new medium town shows lakes or rivers, meadows and the boundary in the browser.

## 5. Player, camera and input

- [x] 5.1 Implement the `setMoveInput` command (screen-relative WASD mapped through the fixed 45° yaw), collision with water and solid objects, and the faster speed on paths. Verify: simulation tests show W moves toward world (−1, 0, −1), movement stops at the shore, and speed is higher on a path tile.
- [x] 5.2 Render the chosen Mini Character with interpolation between ticks and idle, walk, interact and holding animations. Verify: in the browser the character walks with the correct animation and carries a visible item while the backpack is not empty.
- [x] 5.3 Implement the orthographic isometric follow camera with mouse-wheel zoom limits and a shadow box that follows the view. Verify: in the browser the camera stays centred while walking, and zoom stops at both limits.
- [x] 5.4 Implement nearest-interactable highlighting and E interaction dispatch. Verify: a simulation test checks nearest-target selection, and in the browser the highlight appears before pressing E.
- [x] 5.5 Implement fading of buildings that hide the player (screen-space overlap plus depth test, swapping to a cloned transparent material). Verify: in the browser, walking behind a house fades it and leaving restores it, with no leftover transparent materials (check that renderer material counts return to baseline).

## 6. Inventory

- [x] 6.1 Implement the 8-slot, 99-per-stack backpack with stacking, overflow, a full-backpack notice event, and dropping stacks as item piles. Verify: tests cover stacking, overflow into a new slot, a full backpack leaving the item in the world, and drop then pick up again.
- [x] 6.2 Implement storage crate deposit and withdraw. Verify: tests cover moving items between backpack and crate within available space.

## 7. Building

- [x] 7.1 Implement build mode (B), the build menu with costs and locked items, a grid-snapped preview with validity tint, and R to rotate. Verify: a simulation test shows that placing on unowned land, water or an occupied tile is rejected, and in the browser the preview tints invalid and rotates with R.
- [x] 7.2 Implement blueprints: see-through rendering, a remaining-materials label, partial deliveries, the completion animation, and cancel-refund as item piles. Verify: tests cover a partial delivery count, completion making the building work, and a cancel refunding exactly what was delivered.
- [x] 7.3 Implement the move tool, which keeps the building's contents and rotation and costs nothing. Verify: a test shows a moved crate keeps 50 logs at its new location.
- [x] 7.4 Implement painting and removing path and flowerbed tiles with per-tile cost and refund. Verify: a test shows a 6-tile drag deducts 6 tiles' cost and removal refunds it, and paths render as instanced tiles in the browser.
- [x] 7.5 Implement build-mode camera panning, clamped to owned land plus a margin, and the glide back on exit. Verify: in the browser, panning stops at the boundary and exiting build mode recentres on the player.

## 8. Wood production

- [x] 8.1 Implement trees: chops to fell, log drops, a sapling drop chance, stumps, regrowth through a sapling stage, and planting saplings on free grass. Render with instanced meshes. Verify: tests cover the fell yield, stump regrowth timing, and a planted sapling maturing faster than a stump.
- [x] 8.2 Implement sawmill processing (logs → planks plus sawdust over time), collectable output and the sawdust bin that never blocks. Verify: tests cover the output after processing and continued production when sawdust far exceeds any limit.
- [x] 8.3 Implement carpentry crafting of benches, birdhouses and fences, with plank costs, craft time and output to the backpack. Verify: a test shows crafting a birdhouse consumes planks and adds the item after the craft time.

## 9. Economy and request board

- [x] 9.1 Implement the town coin balance, the market stall's instant sale at the tuned prices, and the coin-pop event. Verify: a test shows depositing 10 planks adds 10 × the plank price.
- [x] 9.2 Implement the request board building: up to 3 open requests, fulfilment paying the reward with a delayed replacement, and no expiry. Verify: tests cover fulfilment, the replacement arriving after the delay, and an ignored request remaining open across many days.
- [x] 9.3 Implement town charm from placed decorations, rising on placement and falling on removal. Verify: tests show placing a bench adds its charm value and picking it up removes it.

## 10. Workers

- [x] 10.1 Implement A* pathfinding with path-speed weighting, the incremental navigation grid and route caching. Verify: tests show a longer-but-faster path route is chosen, a faster grass shortcut is chosen, and paths are recalculated after a building blocks the route.
- [x] 10.2 Implement cottage completion spawning a named townsperson with a model and a quirk, walking in from the map edge. Verify: a test checks the resident is created when the cottage completes, and in the browser they walk in.
- [x] 10.3 Implement learning by watching: per-job demonstration counters within view radius, the offer event and "I can do that!" bubble, accept or decline, and town-wide unlocked jobs for direct assignment. Verify: tests cover reaching the threshold, a declined offer staying learnable, and a second resident being assignable without a demonstration.
- [x] 10.4 Implement job state machines for chopper and planter (painted work area), courier (source → destination route) and stall keeper, including idle-and-resume with an indicator. Verify: tests show a chopper idles when every tree is a stump and resumes on regrowth, a courier moves planks sawmill → crate until the crate is full, and a staffed stall sells courier deliveries.
- [x] 10.5 Implement quirks (humming, waving, scheduled napping) within each worker's output budget. Verify: a test shows a napping worker and a worker without a quirk deliver equal output over an in-game day.

## 11. Day/night, Notebook and HUD

- [x] 11.1 Implement the day cycle in the simulation, plus rendering of lighting and colour grading (warm day, cool night, glowing lamps and windows). Verify: a test checks that yields and speeds are identical at night, and in the browser night is cool-tinted and lamps glow.
- [x] 11.2 Implement the Mayor's Notebook: ordered goals, progress tracked even while hidden or not yet visible, claimable coin rewards, collapse, and start hidden. Verify: tests show a goal met early is complete when it appears and claiming adds coins once.
- [x] 11.3 Implement the HUD: top bar (coins, time, charm), backpack bar, side Notebook panel, in-world labels and panels, gentle notices, and the Escape pause menu. Verify: in the browser no panel covers the view unless opened, notices fade on their own, and Escape pauses the simulation (tick count stops).

## 12. Save and load

- [x] 12.1 Implement the versioned save wrapper, IndexedDB storage, the town index, autosave (every 60 seconds and on page hide), and the migration chain. Verify: a round-trip test shows the loaded state equals the saved state, and in the browser closing and reopening the tab continues the town.
- [x] 12.2 Implement the title-screen town list (continue, new, delete with confirmation) and export/import of `.cozytown.json` with validation. Verify: tests show an invalid or newer-version import is rejected without changing existing saves, and in the browser an exported file imports as a playable town.

## 13. Audio and credits

- [x] 13.1 Ask the user to download the chosen Kenney audio packs and choose free-licence music tracks, then extend the import script and credits. Verify: the files are present under `public/assets/audio/` and listed in `CREDITS.md` with their licences. _(Kenney Impact/Interface/RPG/Jingles + 8 Open Lofi tracks (CC0, btahir/open-lofi); a test checks every slot and track file exists.)_
- [x] 13.2 Implement Howler-based sound effects for chop, pick-up, place, build complete, coin pop and UI clicks, plus looping music, with separate music and effects volume settings saved in settings. Verify: in the browser each action plays its sound and the volume sliders affect only their own bus. _(Implemented and verified with synthesised placeholder sounds (sim events → effects bus; separate music/effects volumes unit-tested). Real files now load and play in the browser (chop, tree-fall, day music). Music is a day/night playlist rather than one loop. User listened and approved the music and sounds.)_
- [x] 13.3 Add the credits screen. Verify: the title screen's Credits shows Kenney and every music source with its licence.

## 14. Integration and playtest

- [x] 14.1 Measure performance on a medium map with a developed town (about 10 buildings, 8 workers, full forests) using renderer statistics and an integrated-GPU laptop. Verify: a sustained 60 fps target, never below 30, with the AO quality toggle working. _(User signed off 2026-11-27; no figures recorded.)_
- [x] 14.2 Run the full slice playtest from a fresh town: chop → sawmill → sell → cottage → teach chopper and courier → craft → fulfil a request → buy land. Verify: it is completable in 15–20 minutes both with and without the Notebook, and a short playtest notes file in `docs/` records timings and tuning changes made in `tuning.ts`. _(User signed off 2026-11-27; no timings recorded and no tuning changes made. The loop is also proven end to end by src/sim/slice.test.ts.)_
