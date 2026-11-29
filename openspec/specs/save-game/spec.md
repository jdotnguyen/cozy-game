# save-game Specification

## Purpose

Keeps towns between sessions: automatic saving in the browser, a town list to continue from, and save files the player can export and import as backups.

## Requirements

### Requirement: Autosave
The game SHALL automatically save the current town to browser storage at a regular interval and when the page is hidden or closed.

#### Scenario: Resume after closing the tab
- **WHEN** the player closes the tab and reopens the game
- **THEN** the town can be continued from its most recent autosave

### Requirement: Complete and versioned save
A save SHALL contain everything needed to restore the town exactly:
- seed and town settings
- land ownership
- buildings and their stored items, staff and staff limits
- decorations
- blueprints and delivered materials
- trees and growth timers
- townsfolk, their homes, workplaces and pins
- the delivery queue and open vacancies
- the Town Square and the road
- players, their names and backpacks, including guests who have joined the town
- coins, requests, Notebook progress and time of day
- the town bars, tiers rewarded, level and stars
- recipe workplaces' chosen recipes and progress
- visitors in town, what they want and have bought, and when the next ones arrive

Each save SHALL carry a format version number.

#### Scenario: Round trip
- **WHEN** a town is saved and then loaded
- **THEN** the loaded state equals the saved state

#### Scenario: Visitors saved
- **WHEN** a town is saved while 3 visitors are shopping, then loaded
- **THEN** the same 3 visitors carry on from where they were

#### Scenario: Guests saved as away
- **WHEN** a host saves while Sam is connected, then loads the town later
- **THEN** Sam's player and backpack are in the town, marked away, until Sam joins again

### Requirement: Multiple towns
The title screen SHALL list saved towns. From the list the player SHALL be able to continue a town, start a new one or delete one. Deleting SHALL require confirmation.

#### Scenario: Continue a town
- **WHEN** the player picks a town from the list
- **THEN** that town loads where it was left

### Requirement: Export and import
The player SHALL be able to export a town to a downloadable file and import such a file back. Importing an invalid or newer-version file SHALL fail with a clear message and SHALL NOT change any existing town.

#### Scenario: Import backup
- **WHEN** the player imports a previously exported file
- **THEN** the town appears in the town list and can be played

#### Scenario: Corrupt file
- **WHEN** the player imports a file that is not a valid save
- **THEN** an error message is shown and the existing saves are unchanged

### Requirement: Upgrading older saves
Loading or importing a save from an older format SHALL upgrade it to the current format, without losing the player's buildings, items, coins or progress.

#### Scenario: Older save opens
- **WHEN** the player loads a town saved by an older version of the game
- **THEN** it opens in the current format with its buildings, items, coins and Notebook progress intact

### Requirement: Upgrading version 1 towns
Upgrading a version 1 save SHALL:
- make every resident jobless, putting what they carried down as a pile
- drop taught jobs, pending offers, work areas and courier routes
- make sawmills and stalls unstaffed workplaces, with planks ticked at stalls
- add a Town Square on free owned land, as close as possible to the start point
- add a road to it from the nearest reachable map edge, using only free tiles

#### Scenario: Upgrade a slice town
- **WHEN** a version 1 town with two working choppers and a courier route is loaded
- **THEN** it opens with both residents jobless, the same buildings, items and coins, a Town Square and a road

#### Scenario: No room for a road
- **WHEN** no map edge can be reached from the new square over free tiles
- **THEN** the town opens without a road, and new residents arrive at the Town Square

### Requirement: Upgrading version 2 towns
Upgrading a version 2 save SHALL:
- drop the charm number
- start each bar at what the town already has
- mark the tiers that reaches as rewarded, with their decoration sets and abilities unlocked but no coin gifts or celebrations
- set the level to match
- keep every goal the town hasn't claimed, adding no starter town

A safety copy of the version 2 text SHALL be kept, as for version 1.

#### Scenario: Upgrade a decorated town
- **WHEN** a version 2 town with 4 benches and 10 flowerbeds is loaded
- **THEN** it opens with its Comfort and Nature bars above zero, its benches and flowerbeds unchanged, and no level-up celebration

#### Scenario: Version 1 towns
- **WHEN** a version 1 save is loaded
- **THEN** it is upgraded to version 2 and then to version 3 in one load

### Requirement: Upgrading version 3 towns
Upgrading a version 3 save SHALL:
- keep everything the town has
- add no visitors yet, and schedule the first arrivals
- give the new town settings their defaults
- tick the visitor-menu items on every stall, except birdhouses, which the player may be keeping in storage
- make available at once the reward buildings and abilities of tiers the town has already reached, with no gifts or celebrations

A safety copy of the version 3 text SHALL be kept, as for earlier versions.

#### Scenario: Upgrade a starter town
- **WHEN** a version 3 starter town is loaded
- **THEN** it opens with its buildings, residents and coins unchanged, its stall ticks bread, and visitors begin to arrive in the morning

#### Scenario: Older versions
- **WHEN** a version 1 or 2 save is loaded
- **THEN** it is upgraded step by step to version 4 in one load

### Requirement: Only the host saves
In a shared town, only the host's game SHALL autosave, save on quit or export. A guest's game SHALL never write a save, and Export save file SHALL NOT be offered to a guest.

#### Scenario: Guest leaves
- **WHEN** a guest leaves a town they played in for an hour
- **THEN** no town appears in the guest's saved towns list

### Requirement: Upgrading version 4 towns
Upgrading a version 4 save SHALL:
- keep everything the town has
- give the town's player the name "Mayor" and mark no one away

A safety copy of the version 4 text SHALL be kept, as for earlier versions.

#### Scenario: Upgrade a visitor town
- **WHEN** a version 4 town is loaded
- **THEN** it opens unchanged, with one player named Mayor

#### Scenario: Older versions to 5
- **WHEN** a version 1, 2 or 3 save is loaded
- **THEN** it is upgraded step by step to version 5 in one load
