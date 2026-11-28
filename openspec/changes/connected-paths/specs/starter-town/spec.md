# Spec Delta

## ADDED Requirements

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
