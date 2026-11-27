# Proposal

## Why

The repository holds only a README: there is no game yet. Before investing in content or co-op, we need a 15–20 minute single-player slice that proves the core loop is fun. The loop is: gather wood by hand, process it, sell or build with it, then teach townsfolk to take each chore over until the town runs itself. The slice must be built so online co-op (a later change) can be added without rewriting the game logic.

## What Changes

- New browser game (TypeScript, Vite, React, React Three Fiber, drei) in a previously empty repository.
- A headless game simulation, driven only by commands. Rendering and UI read its state and never mutate it. This is the seam co-op will use.
- A new-town setup screen. It generates a flat, square-grid map (lakes, rivers, forests, rocks, meadows) from a shareable seed, with small, medium or large sizes and a Randomize preview.
- A player character chosen from preset Kenney Mini Characters. WASD moves relative to the screen, E interacts, and B toggles build mode.
- A fixed isometric camera centred on the player, with zoom and no rotation. In build mode it can pan within owned land. Buildings that block the view of the player fade out.
- Land ownership: start on a generous claimed area and buy neighbouring areas for coins, or start with everything unlocked.
- Inventory: an 8-slot backpack (stacks of 99) plus storage crates.
- Building:
  - Placing a building lays a see-through blueprint, which is built once its materials are delivered.
  - R rotates in 90° steps, and a move tool picks up and moves a whole building with its contents.
  - Paths and flowerbeds can be painted; paths speed up walking.
- Wood chain:
  - Trees leave stumps that regrow, and planted saplings grow faster.
  - Sawmill: logs → planks, with sawdust going to a bin.
  - Carpentry bench: planks → benches, birdhouses and fences.
- Economy: coins are the only currency. Selling at a market stall pays instantly.
- A request board in town asks for crafted items. Placing decorations raises the town's charm.
- Workers:
  - Building a cottage brings a townsperson.
  - Townsfolk learn a job by watching the player do it (chop, plant, haul as courier, run the stall).
  - They take the quickest route and have harmless, predictable quirks.
- A day/night cycle that affects only mood. There is no stamina, forced sleep or deadlines, and no way to lose.
- The Mayor's Notebook: an optional, hideable checklist tutorial with small coin rewards.
- Autosave to browser storage, plus export and import of a save file.
- A minimal heads-up display (HUD). Kenney's v2.0 visual style with soft lighting. Kenney sound effects and gentle music.

## Capabilities

### New Capabilities
- `game-simulation`: a headless, command-driven, fixed-tick game state that renderers and UI only observe. This is the multiplayer-ready core.
- `world-generation`: generating the new-town map from a seed and size, and the setup screen with preview and Randomize.
- `land-ownership`: claimed and purchasable land areas, and the "everything unlocked" option.
- `camera`: isometric follow camera, zoom, build-mode panning, and see-through fading of buildings that block the view.
- `player-character`: character selection, movement, interaction and carrying.
- `inventory`: the backpack, item stacks and storage crates.
- `building`: build mode, blueprints, construction by material delivery, rotation, the move tool, and painted paths and flowerbeds.
- `wood-production`: trees, stumps and regrowth, saplings, logs, the sawmill and sawdust, and carpentry crafting.
- `economy`: coins, the market stall, and prices.
- `request-board`: crafted-item requests and town charm.
- `workers`: cottages and residents, learning jobs by watching the player, job execution, pathfinding and quirks.
- `day-night-cycle`: the time-of-day cycle, which affects only lighting and mood.
- `mayor-notebook`: the optional goal checklist and its rewards.
- `save-game`: autosave, load, and save-file export and import.
- `hud`: on-screen interface layout.
- `art-and-audio`: asset sourcing and normalisation, visual style, and sound.

### Modified Capabilities
<!-- None: the project has no existing specs. -->

## Impact

- **Code:** a new application scaffold at the repository root (`package.json`, Vite config, `src/`). There is no existing code to change.
- **Dependencies:**
  - `three`, `@react-three/fiber`, `@react-three/drei`, `react`, `react-dom`, `vite` and `typescript`.
  - A seeded noise and random-number library for map generation.
  - A test runner (Vitest).
- **Assets:** selected CC0 Kenney packs (City Kit Suburban and Commercial, Survival Kit, Nature Kit and Mini Characters, plus Kenney audio) are copied from the user's Downloads into `public/assets/`. Only the GLB and texture files that are used are copied. Kenney packs are CC0; a credits file still names Kenney.
- **Out of scope** (later changes):
  - online co-op
  - a tourist-happiness currency and a tech tree
  - tourists who become residents
  - a food or café chain
  - conveyor belts
  - other biomes
  - reshaping terrain
  - camera rotation
  - mobile and gamepad support
