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
- players and backpacks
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

## ADDED Requirements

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
