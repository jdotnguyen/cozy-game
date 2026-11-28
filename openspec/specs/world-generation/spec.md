# world-generation Specification

## Purpose

Creates each new town's map from a seed and size, and provides the new-town setup screen where the player previews and rerolls layouts before starting.

## Requirements

### Requirement: Seeded map generation
The game SHALL generate a flat square-grid map from a seed and a size. The same seed and size MUST always produce the same map.

#### Scenario: Same seed reproduces map
- **WHEN** two towns are generated with seed "MAPLE-42" at medium size
- **THEN** their terrain, water, forests, rocks and meadows are identical

### Requirement: Map sizes
The setup screen SHALL offer small, medium and large map sizes, with medium selected by default.

#### Scenario: Default size
- **WHEN** the player opens the new-town setup screen
- **THEN** medium is selected

### Requirement: Terrain features
Generated maps SHALL contain grass meadows, at least one body of water (a lake or a river), forest clusters of choppable trees, and rock outcrops. The ground SHALL be flat; there are no height levels.

#### Scenario: Generated map has the needed features
- **WHEN** any seed is generated at any size
- **THEN** the map contains water, forest clusters and rock outcrops, and every tile is either walkable ground or water at a single height

### Requirement: Playable starting area
Generation SHALL guarantee that the starting area is open, buildable land. It MUST contain enough reachable trees to complete the first wood loop, with no water or rock blocking its center.

#### Scenario: Start is never blocked
- **WHEN** any seed is generated
- **THEN** the player's spawn tile and a buildable clearing around it are free, and at least a minimum number of trees are reachable on foot from spawn

### Requirement: Preview, Randomize and shareable seed
The setup screen SHALL show a preview of the generated map. A Randomize button SHALL generate a new seed and refresh the preview. The current seed SHALL be shown as text the player can copy or type in.

#### Scenario: Reroll
- **WHEN** the player presses Randomize
- **THEN** a new seed is shown and the preview updates to that seed's map

#### Scenario: Entering a shared seed
- **WHEN** the player types a seed received from a friend and confirms
- **THEN** the preview shows that seed's map at the selected size

### Requirement: Generated Town Square and road
Generation SHALL place the Town Square in the starting clearing, without covering the spawn tile. It SHALL lay a road in a straight line from the square to one map edge, crossing no water and removing any trees or rocks in its way. When no straight line reaches an edge without water, the road SHALL take the shortest route over land. The same seed and size MUST produce the same square and road.

#### Scenario: Road reaches the edge
- **WHEN** any seed is generated at any size
- **THEN** the map has a Town Square near spawn and a road over land connecting it to an entry tile on the map edge

#### Scenario: River in the way
- **WHEN** every straight line from the square to an edge would cross water
- **THEN** the road follows the shortest land route to an edge instead
