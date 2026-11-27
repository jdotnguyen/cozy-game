# hud Specification

## Purpose

The minimal on-screen interface. It keeps the town in view and shows only the coins, time and charm, the backpack, the Notebook and short-lived notices.

## Requirements

### Requirement: Minimal HUD layout
During play the HUD SHALL show the coin balance, time of day and town charm at the top of the screen, and the backpack's 8 slots with item icons and counts at the bottom. The collapsible Notebook panel SHALL sit at the side.

#### Scenario: HUD during play
- **WHEN** the player is in the world outside build mode
- **THEN** the top bar shows coins, time of day and charm, the bottom bar shows the backpack, and no other panels cover the view unless opened

### Requirement: Systems live in the world
Building inventories, the request board, worker offers and blueprint material needs SHALL appear as small panels or labels anchored to their objects in the world, not as full-screen menus.

#### Scenario: Blueprint label
- **WHEN** the player approaches a blueprint
- **THEN** a label above it shows the remaining materials

### Requirement: Gentle notices
Short-lived notices (backpack full, not enough coins, request fulfilled) SHALL appear briefly without pausing the game, and SHALL never require dismissal.

#### Scenario: Backpack full notice
- **WHEN** a pick-up fails because the backpack is full
- **THEN** a notice appears briefly and fades on its own

### Requirement: Pause menu
Pressing Escape SHALL open a pause menu. It contains resume, settings (volume, Notebook visibility), export save, and quit to title.

#### Scenario: Pause
- **WHEN** the player presses Escape during play
- **THEN** the simulation pauses and the pause menu opens
