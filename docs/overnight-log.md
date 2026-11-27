# Overnight implementation log: add-single-player-slice

Branch: `feat/single-player-slice`. There is one commit per task group. Newest entries are at the bottom.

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

## Blockers / for the user
- **2.3:** review `docs/lineup.png`. To change proportions, edit `PACK_SCALE` and per-model `scale` in `src/assets/manifest.ts`.
