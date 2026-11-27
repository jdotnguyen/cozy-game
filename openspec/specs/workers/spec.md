# workers Specification

## Purpose

Townsfolk who move into cottages, learn jobs by watching the player, and then do those jobs on their own. This turns hand chores into an automated town.

## Requirements

### Requirement: Cottages bring residents
Completing a cottage SHALL cause one new townsperson to arrive and move into it. Each townsperson has a name, a Mini Characters model and one quirk.

#### Scenario: Move-in
- **WHEN** a cottage finishes construction
- **THEN** a named townsperson walks in from the map edge, takes up residence, and becomes available for a job

### Requirement: Learning a job by watching
An unemployed townsperson SHALL watch the player's actions nearby. After the player has done a learnable job enough times within the townsperson's view, the townsperson SHALL show an "I can do that!" bubble and offer to take that job. Learnable jobs in the slice: chopper, planter, courier, stall keeper.

#### Scenario: Learn chopping
- **WHEN** the player fells the required number of trees within view of an unemployed townsperson
- **THEN** the townsperson shows the "I can do that!" bubble, and interacting with them accepts them as a chopper

#### Scenario: Declining an offer
- **WHEN** the player ignores or declines the offer
- **THEN** the townsperson stays unemployed, and the job remains learnable later

### Requirement: Job unlock is remembered
Once any townsperson has learned a job, later townsfolk SHALL be assignable to that job directly, without another demonstration.

#### Scenario: Second chopper
- **WHEN** a new townsperson arrives after chopping was already learned
- **THEN** the player can assign them as a chopper straight away

### Requirement: Job work areas
A chopper or planter SHALL work within a work area the player paints over the map. A courier SHALL move items along a source-to-destination route the player sets between buildings, crates and blueprints. A stall keeper SHALL be assigned to a market stall.

#### Scenario: Courier route
- **WHEN** the player sets a courier route from the sawmill's output to a crate
- **THEN** the courier repeatedly carries planks from the sawmill to the crate while there are planks to move and room for them

### Requirement: Workers do their jobs on their own
Workers SHALL do their jobs continuously, visibly carrying items, without player input. A worker who cannot proceed (nothing to chop, the destination is full) SHALL wait in place, show a small idle indicator, and resume automatically when possible.

#### Scenario: Chopper with no trees
- **WHEN** every tree in a chopper's work area is a stump
- **THEN** the chopper idles with an indicator and resumes chopping when a tree regrows

### Requirement: Quickest route
Workers SHALL take the quickest walking route to their destination, treating path tiles as faster ground. They SHALL use paths only when that is faster overall.

#### Scenario: Path detour is faster
- **WHEN** a path route is longer in tiles but takes less time than walking straight over grass
- **THEN** the worker takes the path route

#### Scenario: Shortcut over grass
- **WHEN** walking straight over grass is faster than detouring to a path
- **THEN** the worker crosses the grass

### Requirement: Quirks are harmless and predictable
Each townsperson's quirk SHALL be cosmetic or follow a visible schedule (for example humming, waving at the player, or napping at a fixed time each day). A quirk MUST NOT reduce a worker's total output over an in-game day compared with a worker without quirks.

#### Scenario: Napping worker keeps pace
- **WHEN** a worker with the napping quirk and a worker without a quirk do the same job for an in-game day under identical conditions
- **THEN** both deliver the same total output
