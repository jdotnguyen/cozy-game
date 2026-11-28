# town-square Specification

## Purpose
Gives every town a centre and a way in: a walkable Town Square and a road from the edge of the map, where new residents arrive and jobless ones gather.

## Requirements

### Requirement: One Town Square per town
Every town SHALL have exactly one Town Square, a walkable 3×3 plaza. It SHALL NOT appear in the build menu and SHALL NOT be removable. The move tool SHALL be able to move and rotate it to any valid spot on owned land.

#### Scenario: Move the square
- **WHEN** the player moves the Town Square with the move tool to a free spot on owned land
- **THEN** it appears there, and the road stays where it was

#### Scenario: Not buildable
- **WHEN** the player opens the build menu
- **THEN** no Town Square is offered

### Requirement: Walkable plaza
Characters SHALL walk across the Town Square freely. Nothing else SHALL be built on its tiles.

#### Scenario: Shortcut through the square
- **WHEN** a resident's quickest route crosses the Town Square
- **THEN** they walk across it

### Requirement: Road from the map edge
Every town SHALL have a road that starts at a fixed entry tile on the map edge. Road tiles SHALL be as fast to walk on as paths.

#### Scenario: Road speed
- **WHEN** a resident walks along the road
- **THEN** they move at path speed

### Requirement: Editing the road
In build mode, the player SHALL be able to paint and remove road tiles on owned land, like paths, at the same material cost and refund. The entry tile SHALL NOT be removable or paintable over. A disconnected road is allowed; it never blocks anything.

#### Scenario: Reroute the road
- **WHEN** the player removes three road tiles and paints three new ones beside them
- **THEN** the stone for the removed tiles is refunded, and stone is charged for the new ones

#### Scenario: Entry tile is fixed
- **WHEN** the player tries to remove the road's entry tile
- **THEN** nothing happens to it, and a notice says the road always starts there

### Requirement: Residents arrive by road
New residents SHALL appear at the road's entry tile and walk to their home. If their home cannot be reached from the entry, they SHALL appear at the Town Square instead. If the square cannot be reached either, they appear at their door.

#### Scenario: Arrival
- **WHEN** a cottage is completed
- **THEN** its resident appears at the road's entry and walks to the cottage
