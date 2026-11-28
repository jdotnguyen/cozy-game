# starter-town Specification

## Purpose
Gives a new town a small working economy on day one: homes, residents and the first businesses beside the Town Square, so the player starts in a living town rather than an empty field.

## Requirements

### Requirement: Starter town in new towns
A new town created with "Start with a small town" SHALL begin with these, built and ready, on owned land near the Town Square:
- 2 cottages, each with one resident who starts jobless
- a forester's hut, a sawmill, a market stall and a courier post
- a request board and a storage crate
- paths joining them to the square, 2 lamps and 2 benches

#### Scenario: Day one
- **WHEN** a town is created with the toggle on
- **THEN** all of these stand beside the square, 2 residents live in the cottages, and the player stands at the spawn point

### Requirement: Starter residents are hired automatically
The starter residents SHALL find work through the normal vacancy system, with no player action, within the first minute of play.

#### Scenario: Hired on their own
- **WHEN** a new starter town runs for 60 seconds with no player input
- **THEN** both residents have workplaces

### Requirement: Hand-made layouts fitted to the land
The starter town SHALL use one of several hand-made layouts, chosen by the seed and rotated to fit. Every tile it uses SHALL be owned, dry land that isn't road or the square. Trees and rocks under it SHALL be cleared. The same seed SHALL give the same starter town.

#### Scenario: Same seed, same town
- **WHEN** two towns are created with the same seed and settings
- **THEN** their starter towns are identical

#### Scenario: Fits every seed
- **WHEN** towns are created for 50 different seeds of each map size
- **THEN** every one gets a complete starter town on owned dry land, and the player, the square and the road are not blocked

### Requirement: Nothing left half placed
If no layout fits, the town SHALL start without a starter town (as if the toggle were off), and the player SHALL be told with a notice.

#### Scenario: No room
- **WHEN** water leaves too little owned land beside the square for any layout
- **THEN** the town starts empty, with a notice that there was no room for the starter town

### Requirement: Starter town toggle
The new-town screen SHALL show "Start with a small town", on by default, and the map preview SHALL show the starter town while it is on. Towns from older saves SHALL never gain a starter town.

#### Scenario: Toggle off
- **WHEN** the player turns the toggle off and starts the town
- **THEN** the town starts with only the square and the road, as before

### Requirement: Starter town counts as already built
Buildings the starter town provides SHALL be unlocked in the build menu from the start, and SHALL NOT complete "build a …" Notebook goals. They count toward the town bars like any building, but the starter town alone SHALL NOT reach tier 1 of any bar.

#### Scenario: Cottage already unlocked
- **WHEN** a starter town opens
- **THEN** the cottage, forester's hut, courier post and storage crate are in the build menu without any sale or build first

#### Scenario: Tiers are earned
- **WHEN** a starter town opens
- **THEN** every bar shows some progress and none has reached tier 1

### Requirement: Starter buildings face a path
Every starter building except lamps SHALL face onto a path, the road or the Town Square: at least one tile directly in front of it SHALL be one of those. This SHALL hold for every layout, on every side of the square, mirrored or not, at every sideways shift the game can use.

#### Scenario: Every front reached
- **WHEN** each starter layout is fitted in every way it can be
- **THEN** every cottage, workplace, bench, request board and crate has a path, road or square tile in front of it

### Requirement: Starter paths form one network
The starter town's path tiles SHALL all be connected to each other through shared edges, and at least one of them SHALL touch the Town Square, so every lane leads back to the square.

#### Scenario: No stray lanes
- **WHEN** each starter layout is fitted in every way it can be
- **THEN** its path tiles form a single connected group that touches the square
