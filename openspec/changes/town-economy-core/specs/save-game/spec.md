# Spec Delta

## MODIFIED Requirements

### Requirement: Complete and versioned save
A save SHALL contain everything needed to restore the town exactly:
- seed and town settings
- land ownership
- buildings and their stored items, staff and staff limits
- blueprints and delivered materials
- trees and growth timers
- townsfolk, their homes, workplaces and pins
- the delivery queue and open vacancies
- the Town Square and the road
- players and backpacks
- coins, charm, requests, Notebook progress and time of day

Each save SHALL carry a format version number.

#### Scenario: Round trip
- **WHEN** a town is saved and then loaded
- **THEN** the loaded state equals the saved state

## ADDED Requirements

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
