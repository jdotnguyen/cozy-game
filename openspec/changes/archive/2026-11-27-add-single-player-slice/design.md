# Design

## Context

- **Starting point:** the repository is empty apart from a README. Motivation is in proposal.md and behaviour in `specs/`.
- **Asset facts** (from inspecting the downloaded Kenney packs in `C:\Users\justi\Downloads`):
  - Every pack ships GLB files.
  - Suburban, Commercial, Industrial, Survival and Mini Characters each share one `Textures/colormap.png` atlas per pack. Suburban also has variation-A/B/C atlases that recolour its houses.
  - Nature Kit's GLBs are in a folder named "GLTF format". They use named flat-colour materials (`grass`, `leafsGreen`, `woodBark`…) and no textures.
  - Each pack uses a different grid unit: Suburban paths and fences step in 0.4, Survival and Commercial in 0.5, Nature in 1.0. Mini Characters stand about 0.67–0.84 tall, as tall as a Suburban house (about 0.74–1.16).
  - Mini Characters has 20 skinned characters. Their clips include idle, walk, sprint, sit, pick-up, interact-left/right, holding-both and emote-yes/no.
- **Library versions:** the installed three.js skills target three r186, React Three Fiber 9.8 and drei 10.7.
- **Later changes the design must allow:**
  - Co-op will make the host's browser run the simulation, with up to 3 guests connecting directly to it.
  - The simulation boundary must not change when that happens.

## Goals / Non-Goals

**Goals:**
- A simulation boundary that co-op can later sit behind unchanged: commands go in, state comes out.
- Smooth rendering on integrated GPUs with a medium map and a developed slice town.
- Asset handling that makes mismatched Kenney packs look like one set.

**Non-Goals:**
- Networking, client-side prediction and reconciliation (co-op change).
- Running the simulation in a Web Worker. It stays isolated enough to move into one later.
- Content and tuning tools beyond a plain data file of numbers.
- Mobile, touch and gamepad input.

## Decisions

### 1. Stack: Vite + React 19 + React Three Fiber 9 + drei 10 + three r186, TypeScript strict
- Pinned to the versions the installed skills document, so generated code matches the APIs.
- Vitest for tests.
- **Alternative:** plain three.js with a separate UI layer. Rejected because the HUD, menus and in-world panels are easier in React, and the simulation is already kept out of React (Decision 2).

### 2. Simulation is a plain TypeScript module with JSON-serialisable state
- `src/sim/` holds no React or three.js imports.
- State is plain data: entity maps keyed by string ids, and a tile grid stored as typed arrays.
- The random number generator is seeded and its state lives inside the game state. `Math.random` is banned in `src/sim`, enforced by a lint rule.
- **API:**
  - `createSim(seed, settings)`
  - `submit(command)`
  - `tick()` at a fixed 20 Hz
  - `getState()`
  - `subscribe(listener)`
- Commands are a discriminated union, and each carries a `playerId`.
- **Player movement:** the player sends a `setMoveInput` command with a screen-space direction. The simulation integrates position each tick. Co-op guests will send the same command.
- **Alternatives:** an ECS library such as bitecs, or React or zustand stores as the source of truth.
  - ECS is unnecessary at this entity count, and it makes serialisation harder.
  - A React-owned store would couple the rules to rendering, and the host could not run them headlessly.

### 3. How rendering and UI read the state
- **3D scene:** reads `getState()` inside `useFrame` and interpolates between the previous and current tick snapshot using an alpha value.
- **React UI:** reads through `useSyncExternalStore`, with selectors that compare values so it only re-renders on change. The simulation publishes after each tick.
- No extra state library is used.
- **Alternative:** zustand. Rejected because it adds a dependency with no benefit, given the simulation already has a subscribe function.

### 4. World units, the grid and asset normalisation
- **One tile is one world unit**, so Nature Kit needs no scaling.
- **Asset manifest:** `src/assets/manifest.ts` maps each game object id to:
  - its GLB path
  - its pack
  - a uniform scale
  - its footprint in tiles
  - its yaw offset
  - optional palette remaps

  Starting scales are about 2.5 for Suburban (0.4 → 1), about 2 for Survival and Commercial (0.5 → 1), and 1 for Nature. Character scale is set so characters stand about two-thirds of a one-storey house. A lineup scene tunes all of these (see tasks).
- **Nature Kit recolour:** at load time, each named material's colour is replaced from `palette.ts`. Material names are stable across the pack, so this is a lookup table.
- **Import script:** `scripts/import-assets.mjs` copies only the allowlisted GLB and texture files from the Downloads packs into `public/assets/<pack>/`, keeping each `Textures/` folder next to its GLBs. The GLBs reference `Textures/colormap.png` externally.
- **Alternative:** convert everything to one merged, compressed glTF using gltf-transform. Deferred; the files are already small (about 1–2k triangles).

### 5. Production buildings assembled from kit pieces
- The sawmill, carpentry bench, market stall and storage shed are each defined as a list of pieces in the manifest: a model id, a local offset and a rotation. Example: Survival `workbench-grind` plus `structure` timber frame plus `tree-log` props.
- They render as one group, and fading and placement treat the group as one object.
- This keeps the village-scale look without modelling anything new.

### 6. Rendering performance
- **Ground:** one generated mesh coloured per tile (vertices blended at grass/sand/shore edges), plus a flat water plane with a shallow-colour shoreline band. Both are generated from the map data, with no tiles.
- **Many identical objects:** trees, stumps, rocks, flowers and path tiles each use one instanced mesh per model variant. Instances are added and removed as simulation entities appear and disappear.
- **Buildings:** individual grouped meshes, since there are only tens of them.
- **Shadows:** one directional light. Its shadow box follows the camera's view and is resized when zooming.
- **Ambient occlusion:** a half-resolution N8AO pass via `@react-three/postprocessing`, behind a quality setting that defaults on and can be turned off.
- **Alternative:** add an outline shader or bloom. Excluded by the spec's "no heavy post-processing".

### 7. Camera and seeing through buildings
- **Camera:** an orthographic camera at a classic isometric angle (yaw 45°, pitch about 35.26°). Zoom scales the orthographic frustum.
- **Movement keys:** WASD maps to screen directions, which are rotated into world space by the fixed yaw. W moves toward world (−1, 0, −1), normalised.
- **Finding buildings in the way:** each frame, project the player's bounding box to screen space. A building is fading when its screen-space bounding box overlaps the player's and it is closer to the camera along the view direction.
- **Fading:** fading buildings swap to a cloned material with `transparent: true` and opacity animated to about 0.3, then swap back to the shared material when they stop fading.
- **Alternative:** a dithered transparency shader. Kept in reserve if transparent sorting artefacts appear.

### 8. Pathfinding
- A* on the tile grid with 8 directions. No corner-cutting past blocked tiles.
- Step cost is tile distance divided by tile speed (grass 1.0, path 1.6), which makes workers choose paths only when they are faster overall.
- A navigation grid is kept in the simulation and updated incrementally when buildings, blueprints or paths change.
- Paths are cached per destination per job route, and recalculated when the navigation grid's version number changes.
- **Alternative:** flow fields. Unnecessary at slice worker counts (under 20).

### 9. Workers learning by watching
- Each unemployed townsperson keeps a per-job demonstration counter.
- When the player completes a learnable action (fell a tree, plant a sapling, deliver to a blueprint or building, sell at a stall) within the townsperson's view radius, the counter goes up.
- At the threshold the townsperson emits an offer event. Accepting it sends an `assignJob` command.
- Learned jobs are recorded town-wide (`state.unlockedJobs`).
- Jobs run as small per-job state machines in the simulation (seek target → walk → act → deliver), driven by Decision 8.
- **Quirks:** scheduled quirks such as napping use time that is already budgeted. The worker's daily output is capped by an action rate, and the nap fits inside the slack. A spec test checks that output is unchanged.

### 10. World generation
- Seeded value noise from the in-state random generator. No `simplex-noise` dependency, so determinism stays within the simulation.
- Separate noise fields decide water, forest density and rock placement. A river is drawn as a noise-perturbed walk between map edges.
- A clear radius around spawn is forced to grass, and a minimum number of trees is guaranteed in a ring around it.
- **Map sizes:** small 64², medium 96², large 128² tiles.
- **Land areas:** 16×16-tile areas. The starting claim is the 2×2 group of areas around spawn (32×32 tiles).
- **Seeds:** shown as a short human-readable word-number pair, hashed to a 32-bit number.
- **Preview:** a 2D top-down canvas render of the generated tile data, which is quick to redraw when rerolling.

### 11. Saving and loading
- The save is the game state serialised to JSON, wrapped as `{ formatVersion, savedAt, townName, state }`.
- Saves are stored in IndexedDB via `idb-keyval`, one key per town plus an index of towns.
- **Autosave:** every 60 seconds of simulation time and on `visibilitychange` to hidden.
- **Export:** a `.cozytown.json` download. Import checks the shape and version first, and only adds a town; it never overwrites one.
- **Migrations:** a `migrations[version]` chain is used on load.
- **Alternative:** localStorage. Rejected because its about 5 MB limit could be reached by large maps with many towns.

### 12. Audio
- Howler.js, with separate buses for music and effects that follow the volume settings.
- Sound effects come from Kenney's audio packs (copied by the import script once the user downloads them).
- Music: free-licence tracks, listed with their licences in credits.

### 13. Balance numbers in one data file
- `src/sim/tuning.ts` holds every number: chops per tree, log yield, sapling chance, regrowth and grow times, sawmill rate and ratios, crafting costs, prices, land prices, demonstration thresholds, day length, and path speed.
- The specs fix only relationships between numbers (for example, planks sell for more per log than raw logs). Tests check those relationships against `tuning.ts`.

## Risks / Trade-offs

- **[Floating-point movement differs across machines]** → Acceptable. Co-op uses an authoritative host rather than lockstep, so only same-machine determinism is required, and that is what replay tests check.
- **[Pack scale factors look wrong next to each other]** → The lineup scene is an early task. Scale values live in the manifest, so fixes are data edits.
- **[Nature Kit still looks off after recolouring]** → It is used only for small props. Each one can be replaced by a Survival Kit equivalent or dropped.
- **[Transparent-material sorting artefacts when fading]** → Fall back to a dithered transparency shader (Decision 7).
- **[Shadow and AO cost on integrated GPUs]** → Shadow box fitted to the view, half-resolution AO, and a quality toggle. Measure with three.js renderer statistics during the performance task.
- **[The learn-by-watching thresholds feel grindy]** → Low default thresholds in `tuning.ts`, tuned by playtesting the 15–20 minute target.
- **[Large maps slow pathfinding]** → Worker counts are small, paths are cached per route, and A* is bounded by distance. Large maps stay a choice, not the default.

## Migration Plan

New project, so there is no migration. The save format starts at version 1 with an empty migration chain.

## Open Questions

- Which background music tracks to use. This can be chosen when audio is implemented and changes nothing else.
- Which Kenney audio packs to download (for example Interface Sounds, Impact Sounds and RPG Audio). The user downloads them when the audio task starts.
