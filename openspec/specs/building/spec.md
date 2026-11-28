# building Specification

## Purpose

Lets the player shape the town: placing building blueprints that are built from delivered materials, rotating and moving buildings, and painting paths and flowerbeds.

## Requirements

### Requirement: Build mode toggle
Pressing B or the HUD Build button SHALL toggle build mode. Build mode SHALL show a menu of buildable items with their material costs, and a Decorations section grouped by set with coin prices. Items the player has not yet unlocked SHALL be shown as locked with what unlocks them (for example "Nature tier 1"). The entry a tracked goal needs SHALL be marked.

#### Scenario: Open build menu
- **WHEN** the player presses B
- **THEN** build mode opens with the buildable items and their costs, and pressing B again closes it

#### Scenario: Locked decoration set
- **WHEN** Culture has not reached tier 1
- **THEN** the Statues set shows as locked with "Culture tier 1"

### Requirement: Grid placement preview
In build mode, the selected item SHALL follow the mouse, snapped to the grid, as a preview. The preview SHALL show whether the spot is valid: on owned land, not overlapping anything, and not on water. Clicking a valid spot SHALL place the item.

#### Scenario: Invalid spot
- **WHEN** the preview overlaps an existing building or water
- **THEN** it is tinted as invalid and clicking does nothing

### Requirement: Rotation
While placing or moving an item, pressing R SHALL rotate it 90° clockwise.

#### Scenario: Rotate before placing
- **WHEN** the player presses R twice while previewing a market stall
- **THEN** the preview faces the opposite direction and is placed that way

### Requirement: Blueprints built from delivered materials
Placing a building SHALL create a see-through blueprint showing the materials still needed. Players or couriers deliver materials by interacting with it. When all materials are delivered, a short construction animation SHALL play and the building SHALL become functional.

#### Scenario: Partial delivery
- **WHEN** a sawmill blueprint needs 20 planks and the player delivers 12
- **THEN** the blueprint shows 8 planks remaining

#### Scenario: Completion
- **WHEN** the final required material is delivered
- **THEN** the construction animation plays and the building starts working

### Requirement: Cancelling a blueprint refunds materials
Cancelling a blueprint SHALL return every material already delivered to it, dropped as item piles at its location.

#### Scenario: Cancel half-built blueprint
- **WHEN** the player cancels a blueprint holding 12 planks
- **THEN** the blueprint disappears and a pile of 12 planks appears in its place

### Requirement: Move tool
Build mode SHALL include a move tool. It picks up a completed building with its contents and stored items, then places it elsewhere on valid owned land, including rotation, at no cost.

#### Scenario: Move a full crate
- **WHEN** the player moves a crate holding 50 logs to a new spot
- **THEN** the crate appears at the new spot still holding 50 logs

### Requirement: Painting paths and flowerbeds
Build mode SHALL let the player paint path tiles and flowerbed tiles onto owned ground by clicking or dragging, at a small material cost per tile. The player SHALL also be able to remove them, which refunds the cost.

#### Scenario: Drag a path
- **WHEN** the player drags across 6 tiles with the path brush and has enough materials
- **THEN** 6 path tiles are created and the materials for 6 tiles are deducted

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
