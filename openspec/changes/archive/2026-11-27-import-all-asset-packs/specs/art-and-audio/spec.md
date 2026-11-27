# Spec Delta

## MODIFIED Requirements

### Requirement: Consistent Kenney art set
The game's 3D models SHALL come from the chosen Kenney packs:
- Survival Kit as the main source for trees, stumps, logs, rocks, tools, crates and benches
- City Kit Suburban, City Kit Commercial and City Kit Industrial for houses, shops and workshops
- Mini Characters for people
- Nature Kit only to fill gaps (flowers, bushes, crops, extra tree types)
- Food Kit and Furniture Kit for goods and furnishings
- Train Kit, Car Kit and Watercraft Kit for vehicles and boats
- Coaster Kit for stalls and attractions

Nature Kit and Furniture Kit colours SHALL be remapped to the shared palette so they match the other packs.

#### Scenario: Recoloured Nature Kit prop
- **WHEN** a Nature Kit flower is shown next to Survival Kit trees
- **THEN** its colours come from the shared palette, not Nature Kit's original colours

#### Scenario: Recoloured Furniture Kit prop
- **WHEN** a Furniture Kit table is shown next to a Survival Kit crate
- **THEN** its colours come from the shared palette, not Furniture Kit's original colours

### Requirement: Unified scale
All models SHALL be placed on one shared tile grid, using a scale factor per pack. Characters SHALL stand about two-thirds the height of a one-storey house, for a toy-like look.

#### Scenario: Side-by-side lineup
- **WHEN** a character, a suburban house, a Survival Kit tree and a crate are placed next to each other
- **THEN** the character is about two-thirds the house's height, and each object fills its intended tile footprint

#### Scenario: Vehicles beside people
- **WHEN** a car, a locomotive, a character and a one-storey house are placed next to each other
- **THEN** the car is about as tall as the character and about two tiles long, and the locomotive is taller than the car and no taller than the house

#### Scenario: Furnishings and food
- **WHEN** a chair, a piece of food and a character are placed next to each other
- **THEN** the chair is shorter than the character, and the food is narrower than half a tile

#### Scenario: Stalls, boats and track
- **WHEN** a food stall, a small fishing boat and a straight train track piece are placed on the grid
- **THEN** the stall's body covers two by two tiles and stands taller than a character, the boat is two to three tiles long, and the track is one tile wide

### Requirement: Credits
The game SHALL include a credits screen naming Kenney, each Kenney 3D pack in the project, and every third-party music source with its licence.

#### Scenario: Credits listed
- **WHEN** the player opens credits from the title screen
- **THEN** Kenney, all of its 3D packs in the project and each music source are listed with their licence
