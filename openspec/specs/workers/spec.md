# workers Specification

## Purpose

Townsfolk who move into cottages and townhouses, take jobs at workplaces, and keep a daily routine: to work at dawn, home at dusk. This turns hand chores into an automated town.

## Requirements

### Requirement: Cottages bring residents
Completing a home SHALL bring new townsfolk to live in it: one for a cottage and two for a townhouse. They arrive along the road. Each townsperson has a name, a Mini Characters model and one quirk.

#### Scenario: Move-in
- **WHEN** a cottage finishes construction
- **THEN** a named townsperson walks in along the road, takes up residence, and takes the oldest open vacancy if there is one

#### Scenario: Townhouse
- **WHEN** a townhouse finishes construction
- **THEN** two named townsfolk arrive and both live there

### Requirement: Workers do their jobs on their own
Workers SHALL do their workplace's work continuously, visibly carrying items, without player input:
- foresters chop and replant
- sawyers saw
- stall keepers sell
- couriers deliver

A worker who cannot proceed SHALL wait at their workplace, show a small idle indicator with the reason, and resume automatically when possible. Examples are nothing to chop, or an output store that is full.

#### Scenario: Chopper with no trees
- **WHEN** every tree within a forester's hut's radius is a stump
- **THEN** its foresters idle with an indicator and resume chopping when a tree regrows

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

### Requirement: Daily routine
Townsfolk SHALL keep a daily routine. At dawn they walk from home to their workplace, or to the Town Square if jobless. During the day they work. At dusk they finish what they are doing, hand in or store anything they carry, and walk home. They stay home at night.

#### Scenario: Dusk
- **WHEN** dusk falls while a courier is carrying planks
- **THEN** the courier finishes or stores the delivery, then walks home

#### Scenario: Dawn
- **WHEN** dawn breaks
- **THEN** every resident leaves home for their workplace or the Town Square
