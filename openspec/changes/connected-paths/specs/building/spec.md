# Spec Delta

## ADDED Requirements

### Requirement: Paths join up
Path tiles SHALL be drawn as one joined surface. A path tile SHALL show no kerb on an edge that meets another path tile, a road tile or the Town Square, and SHALL show a kerb on every other edge. Where a path turns or widens, the kerb line SHALL stay unbroken at the corner. How a path tile looks SHALL depend only on its neighbours, never on chance.

#### Scenario: A straight lane
- **WHEN** the player paints a straight line of 5 path tiles across open grass
- **THEN** the tiles join with no kerb between them, a kerb runs along both long sides, and each end is closed by a kerb

#### Scenario: A turn
- **WHEN** the player paints an L-shaped path
- **THEN** the kerb follows the outside and the inside of the turn without a gap

#### Scenario: Meeting the road
- **WHEN** a path tile is painted next to a road tile
- **THEN** the edge between them has no kerb

#### Scenario: Changing a neighbour
- **WHEN** the player removes a path tile from the middle of a lane
- **THEN** the tiles on either side gain a kerb on the edge that faced it

#### Scenario: Same paths, same look
- **WHEN** the same town is opened twice
- **THEN** every path tile looks the same both times
