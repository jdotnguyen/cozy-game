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

Each save SHALL carry a format version number.

#### Scenario: Round trip
- **WHEN** a town is saved and then loaded
- **THEN** the loaded state equals the saved state

## ADDED Requirements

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
