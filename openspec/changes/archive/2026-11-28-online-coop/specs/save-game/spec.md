# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
