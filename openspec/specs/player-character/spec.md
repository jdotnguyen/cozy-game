# player-character Specification

## Purpose

The mayor character the player controls directly: choosing them, moving them, and how they interact with and carry things in the world.

## Requirements

### Requirement: Character selection
The new-town setup screen SHALL let the player choose their character from a preset set of Mini Characters models.

#### Scenario: Chosen character appears
- **WHEN** the player selects a character and starts the town
- **THEN** that model is used for the player character in the world

### Requirement: Screen-relative WASD movement
W, A, S and D SHALL move the character up, left, down and right on screen, with diagonals from combined keys. The character SHALL be blocked by water, buildings and other solid objects.

#### Scenario: W moves up the screen
- **WHEN** the player holds W
- **THEN** the character walks toward the top of the screen and plays the walk animation

#### Scenario: Blocked by water
- **WHEN** the player walks into a lake edge
- **THEN** the character stops at the shore

### Requirement: Faster on paths
The character SHALL move faster while standing on a path tile than on bare ground.

#### Scenario: Path speed-up
- **WHEN** the character walks from grass onto a path
- **THEN** their movement speed increases while on the path

### Requirement: Contextual interaction
Pressing E SHALL perform the action of the nearest interactable object within reach (for example chop tree, pick up item, deposit into building, take from crate, open request board). The target SHALL be highlighted before the key is pressed.

#### Scenario: Chop the highlighted tree
- **WHEN** a tree is the nearest interactable and the player presses E
- **THEN** the character plays the interact animation and the tree receives a chop

#### Scenario: Nothing in reach
- **WHEN** no interactable is in reach and the player presses E
- **THEN** nothing happens and no error is shown

### Requirement: Visible carrying
While the character's backpack holds items, the character SHALL show the item from the most recently picked-up slot being carried, using the holding animation.

#### Scenario: Carrying logs
- **WHEN** the player picks up logs
- **THEN** the character walks with a log visibly carried
