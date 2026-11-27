# game-simulation Specification

## Purpose

Owns the authoritative game state and the rules that change it. It is a headless, deterministic simulation that renderers and the UI only observe, so a later co-op change can run the same rules on a host.

## Requirements

### Requirement: State changes only through commands
The simulation SHALL change game state only by applying commands. Each command is a serialisable record of a player intent (for example move, interact, place blueprint) tagged with the issuing player's id. Rendering and UI code MUST NOT mutate game state directly.

#### Scenario: UI action becomes a command
- **WHEN** the player clicks to place a sawmill blueprint
- **THEN** a place-blueprint command carrying the player id, building type, tile and rotation is submitted to the simulation, and the blueprint appears only after the simulation applies it

#### Scenario: Invalid command is rejected without side effects
- **WHEN** a command is submitted that the rules do not allow (for example placing on unowned land)
- **THEN** the simulation leaves state unchanged and reports a rejection reason that the UI can show

### Requirement: Fixed-tick deterministic simulation
The simulation SHALL advance in fixed ticks, independent of frame rate. Given the same seed, initial state and ordered command list, it MUST produce identical state.

#### Scenario: Replay produces identical state
- **WHEN** a recorded seed and command log are replayed twice from the same starting state
- **THEN** both runs end with byte-identical serialised state

#### Scenario: Frame rate does not change outcomes
- **WHEN** the same session runs at 30 fps and at 144 fps
- **THEN** simulated outcomes such as tree regrowth and worker trips complete after the same number of ticks

### Requirement: Simulation runs without rendering
The simulation SHALL be runnable without a browser, a WebGL context or React, so that it can be unit tested and later hosted for co-op.

#### Scenario: Headless test run
- **WHEN** the simulation is created and ticked from a Node test with no DOM
- **THEN** it runs and its state can be inspected

### Requirement: Multiple player entities supported
Game state SHALL model players as a collection keyed by player id, even though the slice has exactly one local player.

#### Scenario: Single-player session uses the player collection
- **WHEN** a new single-player town starts
- **THEN** state contains one player entry keyed by the local player id, and every per-player command addresses it by that id

### Requirement: No failure states
The rules SHALL contain no way to lose: no bankruptcy, starvation, combat, forced sleep or hard deadlines. Shortages may only slow progress.

#### Scenario: Out of coins
- **WHEN** the player has zero coins and no sellable goods
- **THEN** the game continues, and trees, stumps and saplings remain gatherable so that progress can resume
