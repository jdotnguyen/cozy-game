# wood-production Specification

## Purpose

The slice's production chain: renewable forestry, the sawmill that turns logs into planks and sawdust, and the carpentry bench that turns planks into decorations.

## Requirements

### Requirement: Chopping trees
A tree SHALL take several chops to fell. A felled tree SHALL yield logs and leave a stump.

#### Scenario: Fell a tree
- **WHEN** the player chops a tree the required number of times
- **THEN** the tree is replaced by a stump and log items drop beside it

### Requirement: Stumps regrow
A stump SHALL regrow into a full tree after a regrowth period, with a visible sapling stage in between.

#### Scenario: Natural regrowth
- **WHEN** a stump is left alone for its regrowth period
- **THEN** it becomes a sapling and then a choppable tree

### Requirement: Planting saplings
Chopping SHALL sometimes yield saplings. A sapling can be planted on any free grass tile and SHALL grow into a tree faster than a stump regrows.

#### Scenario: Plant a sapling
- **WHEN** the player plants a sapling on a free grass tile
- **THEN** a young tree appears there and becomes choppable sooner than a stump would

### Requirement: Sawmill processing
A sawmill SHALL accept logs and, over a processing time, output planks, plus sawdust as a byproduct. It SHALL saw only while someone works it: a sawyer on duty at it, or the player standing within reach of it. Output SHALL wait in the sawmill until it is collected or delivered.

#### Scenario: Process logs
- **WHEN** the player deposits 10 logs into a sawmill and stays beside it
- **THEN** after processing, planks and sawdust are available to collect from it

#### Scenario: Unattended sawmill waits
- **WHEN** a sawmill holds logs, has no sawyer on duty, and the player walks away
- **THEN** sawing pauses, and resumes when the player returns or a sawyer arrives

### Requirement: Sawdust bin
Sawdust SHALL collect in a bin at the sawmill, and SHALL never block plank production. In the slice it has no further use.

#### Scenario: Sawdust never blocks
- **WHEN** a sawmill has processed far more logs than any storage limit
- **THEN** plank production continues uninterrupted

### Requirement: Carpentry crafting
A carpentry bench SHALL turn planks into decorations: benches, birdhouses and fence sections. Each has a fixed plank cost and crafting time. Crafted items go to the player's backpack and can be placed in build mode.

#### Scenario: Craft a birdhouse
- **WHEN** the player selects birdhouse at the carpentry bench while holding enough planks
- **THEN** the planks are consumed and, after the crafting time, a birdhouse item is added to the backpack

### Requirement: Forester's hut
A forester's hut SHALL be a workplace whose foresters chop mature trees within a fixed radius of it. They gather the logs and saplings into the hut's store and replant saplings on free grass within the radius. The radius SHALL be shown while placing or moving the hut and in its Manage panel. Trees outside owned land MAY be chopped.

#### Scenario: Forester at work
- **WHEN** a forester's hut has a forester and mature trees within its radius
- **THEN** the forester fells them one by one and carries the logs into the hut's store

#### Scenario: Replanting
- **WHEN** the hut's store holds saplings and there is free grass within its radius
- **THEN** a forester plants saplings there
