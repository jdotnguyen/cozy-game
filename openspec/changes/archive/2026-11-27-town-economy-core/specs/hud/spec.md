# Spec Delta

## MODIFIED Requirements

### Requirement: Systems live in the world
These SHALL appear as small panels, cards or labels anchored to their objects in the world, not as full-screen menus:
- building inventories
- the request board
- blueprint material needs
- business cards and workplace Manage panels

#### Scenario: Blueprint label
- **WHEN** the player approaches a blueprint
- **THEN** a label above it shows the remaining materials

#### Scenario: Business card
- **WHEN** the player approaches a workplace
- **THEN** a card above it shows its staff, vacancies and today's figure

### Requirement: Pause menu
Pressing Escape SHALL pause the simulation and open a pause menu. It contains resume, Settings (the Settings page), export save, and quit to title.

#### Scenario: Pause
- **WHEN** the player presses Escape during play
- **THEN** the simulation pauses and the pause menu opens

## ADDED Requirements

### Requirement: Jobs board button
The HUD SHALL include a Jobs button that opens and closes the town jobs board, also toggled by J. The board SHALL sit at the side of the screen, like the Notebook, without pausing the game.

#### Scenario: Toggle the board
- **WHEN** the player presses J twice
- **THEN** the jobs board opens and then closes, and the game keeps running
