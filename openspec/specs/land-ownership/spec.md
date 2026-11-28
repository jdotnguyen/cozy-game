# land-ownership Specification

## Purpose

Decides where the player may build. The town starts on a claimed area and grows by buying neighbouring areas, with an option to start with everything unlocked.

## Requirements

### Requirement: Map divided into land areas
The map SHALL be divided into land areas. At the start, the area containing the spawn point SHALL be owned and the rest unowned.

#### Scenario: Initial ownership
- **WHEN** a new town starts with default settings
- **THEN** only the starting area is owned, and its boundary is visibly marked

### Requirement: Generous starting area
The starting area SHALL be large enough to hold the full first loop: a sawmill, a market stall, a carpentry bench, a cottage, storage crates and paths, without buying land.

#### Scenario: First loop fits
- **WHEN** the player places one of each slice building in the starting area
- **THEN** all of them fit without needing more land

### Requirement: Buying adjacent areas
The player SHALL be able to buy an unowned area that borders owned land by paying its coin price. Early areas SHALL be cheap relative to early income.

#### Scenario: Buy a neighbouring area
- **WHEN** the player selects an unowned area next to owned land and has enough coins
- **THEN** the coins are deducted and the area becomes owned

#### Scenario: Not enough coins
- **WHEN** the player selects an affordable-looking area but lacks the coins
- **THEN** the purchase is refused, the price and shortfall are shown, and nothing changes

### Requirement: Building restricted to owned land
Blueprints, paths and flowerbeds SHALL be placeable only on owned land. Gathering (chopping, collecting) SHALL be allowed anywhere on the map.

#### Scenario: Chop outside owned land
- **WHEN** the player chops a tree in an unowned forest
- **THEN** the logs are collected normally

### Requirement: Everything-unlocked option
The setup screen SHALL offer a "Start with everything unlocked" option. With it, all land is owned from the start, every building and decoration set is in the build menu, and every tier ability is available. Bars and the town level still rise and celebrate.

#### Scenario: Sandbox start
- **WHEN** a town is created with the option enabled
- **THEN** every area is owned and no land purchases are offered

#### Scenario: Sandbox build menu and jobs
- **WHEN** a town is created with the option enabled
- **THEN** every building, including the workplaces and the townhouse, is unlocked in the build menu, and any resident can be assigned to any workplace

#### Scenario: Sandbox abilities
- **WHEN** a town is created with the option enabled
- **THEN** every decoration set is in the build menu and every tier ability (such as quick travel) works from the start
