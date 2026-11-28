# Spec Delta

## ADDED Requirements

### Requirement: Generated Town Square and road
Generation SHALL place the Town Square in the starting clearing, without covering the spawn tile. It SHALL lay a road in a straight line from the square to one map edge, crossing no water and removing any trees or rocks in its way. When no straight line reaches an edge without water, the road SHALL take the shortest route over land. The same seed and size MUST produce the same square and road.

#### Scenario: Road reaches the edge
- **WHEN** any seed is generated at any size
- **THEN** the map has a Town Square near spawn and a road over land connecting it to an entry tile on the map edge

#### Scenario: River in the way
- **WHEN** every straight line from the square to an edge would cross water
- **THEN** the road follows the shortest land route to an edge instead
