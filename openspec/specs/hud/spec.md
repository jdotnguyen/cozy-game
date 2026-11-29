# hud Specification

## Purpose

The minimal on-screen interface. It keeps the town in view and shows only the coins, time and charm, the backpack, the Notebook and short-lived notices.

## Requirements

### Requirement: Minimal HUD layout
During play the HUD SHALL show the coin balance, time of day and the town level badge at the top of the screen, and the backpack's 8 slots with item icons and counts at the bottom. The collapsible Notebook panel SHALL sit at the side, and a small Build button SHALL sit beside the backpack.

#### Scenario: HUD during play
- **WHEN** the player is in the world outside build mode
- **THEN** the top bar shows coins, time of day and the town level, the bottom bar shows the backpack and the Build button, and no other panels cover the view unless opened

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

### Requirement: Gentle notices
Short-lived notices (backpack full, not enough coins, request fulfilled) SHALL appear briefly without pausing the game, and SHALL never require dismissal.

#### Scenario: Backpack full notice
- **WHEN** a pick-up fails because the backpack is full
- **THEN** a notice appears briefly and fades on its own

### Requirement: Pause menu
Pressing Escape SHALL open a menu. With no guests connected, it SHALL pause the simulation. It contains resume, Settings (the Settings page), Invite friends, export save, and quit to title. While guests are connected it SHALL not pause the simulation and SHALL also list the players in town. On a guest's screen it SHALL contain resume, Settings, the players in town and Leave town, with no export or Invite friends.

#### Scenario: Pause
- **WHEN** the player presses Escape during solo play
- **THEN** the simulation pauses and the pause menu opens

#### Scenario: Guest menu
- **WHEN** a guest presses Escape
- **THEN** the menu opens with Resume, Settings, the players in town and Leave town, and the town keeps running

### Requirement: Jobs board button
The HUD SHALL include a Jobs button that opens and closes the town jobs board, also toggled by J. The board SHALL sit at the side of the screen, like the Notebook, without pausing the game.

#### Scenario: Toggle the board
- **WHEN** the player presses J twice
- **THEN** the jobs board opens and then closes, and the game keeps running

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

### Requirement: Invite panel
Invite friends SHALL ask for the host's name (1–16 characters, remembered on this device, default "Mayor"), then show the room code with a Copy button, how many guests have joined out of 3, and Stop inviting. While the room is open, a small chip in the top bar SHALL show the code and the number of players, and clicking it SHALL reopen the panel.

#### Scenario: Copy the code
- **WHEN** the host chooses Copy
- **THEN** the code is on the clipboard and the button briefly reads "Copied"

#### Scenario: Room chip
- **WHEN** the room is open with 2 guests
- **THEN** the top bar shows the code and "3 players"
