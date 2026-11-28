# Spec Delta

## MODIFIED Requirements

### Requirement: Minimal HUD layout
During play the HUD SHALL show the coin balance, time of day and the town level badge at the top of the screen, and the backpack's 8 slots with item icons and counts at the bottom. The collapsible Notebook panel SHALL sit at the side, and a small Build button SHALL sit beside the backpack.

#### Scenario: HUD during play
- **WHEN** the player is in the world outside build mode
- **THEN** the top bar shows coins, time of day and the town level, the bottom bar shows the backpack and the Build button, and no other panels cover the view unless opened

## ADDED Requirements

### Requirement: Town level badge and Town panel
The level badge SHALL show the rank name, level and progress toward the next level. Clicking it or pressing T SHALL open and close the Town panel at the side, without pausing. The panel SHALL show:
- each bar's tier, its progress to the next tier, and the next reward
- the level and the stars
- "Go to the square" once quick travel is unlocked

#### Scenario: Open the Town panel
- **WHEN** the player presses T
- **THEN** the Town panel opens with all six bars, and pressing T again closes it

### Requirement: Build button
The Build button SHALL toggle build mode, like B. It SHALL pulse gently while a tracked goal needs a new building or tool.

#### Scenario: Click to build
- **WHEN** the player clicks the Build button
- **THEN** build mode opens
