# objective-tracking Specification

## Purpose
Shows the player where a Notebook goal can be done: one tracked goal at a time, marked in the world with a tile tint and an arrow at the edge of the screen.

## Requirements

### Requirement: Track one goal
Clicking a goal in the Notebook SHALL track it, and clicking it again SHALL stop tracking it. Tracking another goal SHALL replace the current one. A tracked goal SHALL be marked in the Notebook.

#### Scenario: Switch goals
- **WHEN** the player tracks "Sell 10 planks" and then clicks "Build a cottage"
- **THEN** only "Build a cottage" is tracked

### Requirement: Goal targets
Each goal SHALL have a target in the world:
- a goal about a specific thing (the stall, the request board) targets that thing
- a goal about a kind of thing (a tree, a log pile) targets the nearest one to the player, rechecked as they move

#### Scenario: Nearest tree
- **WHEN** "Chop 5 logs" is tracked
- **THEN** the nearest choppable tree is the target, and after it is felled the next nearest becomes the target

### Requirement: Build hints for goals that need a building
A goal that needs a new building or tool SHALL, while no blueprint for it exists, pulse the HUD Build button and mark that entry in the build menu. Once a blueprint exists, the blueprint SHALL be the target.

#### Scenario: Cottage blueprint
- **WHEN** "Build a cottage" is tracked and the player places a cottage blueprint
- **THEN** the Build button stops pulsing and the blueprint is the target

### Requirement: Marking the target in the world
The target's tiles SHALL get a subtle tint. When the target is off-screen, an arrow at the screen edge SHALL point toward it. Neither SHALL hide the scene or block clicks.

#### Scenario: Off-screen target
- **WHEN** the tracked target is behind the camera's view to the north-east
- **THEN** an arrow at the screen edge points north-east, and it disappears when the target comes into view

### Requirement: Completing a tracked goal
When a tracked goal completes, a chime SHALL play and tracking SHALL stop.

#### Scenario: Chime
- **WHEN** the tracked "Sell 10 planks" goal reaches 10
- **THEN** the chime plays, and nothing is tracked

### Requirement: Tracking is personal
Tracking SHALL belong to the local player's view only. It SHALL NOT be saved, change the simulation, or show to other players.

#### Scenario: Not saved
- **WHEN** the player tracks a goal, then saves and reloads the town
- **THEN** nothing is tracked
