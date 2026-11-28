# inventory Specification

## Purpose

Holds the items the player carries and stores: an 8-slot backpack with large stacks, plus storage crates placed in town.

## Requirements

### Requirement: Backpack slots and stacks
Each player SHALL have a backpack with 8 slots. A slot SHALL hold one item type, up to 99 of it.

#### Scenario: Stacking
- **WHEN** the player picks up logs while a slot already holds 40 logs
- **THEN** the logs are added to that slot, up to 99

#### Scenario: Overflow to new slot
- **WHEN** a log stack is at 99 and more logs are picked up
- **THEN** the extra logs go into an empty slot

### Requirement: Full backpack
When an item cannot fit in the backpack, it SHALL stay in the world, and the player SHALL see a gentle "backpack full" notice. No items are destroyed.

#### Scenario: Picking up with a full backpack
- **WHEN** every slot is full of other items and the player tries to pick up planks
- **THEN** the planks stay on the ground and a backpack-full notice appears

### Requirement: Storage crates
Storage crates SHALL be buildable. Each crate holds items in its own slots, and players and couriers can deposit into or withdraw from it. Pressing E at a crate SHALL deposit the highlighted backpack slot. If that slot is empty, it deposits the item most recently picked up. With nothing to deposit, it opens the crate.

#### Scenario: Deposit into crate
- **WHEN** the player's highlighted slot holds logs and they interact with a crate
- **THEN** the logs move from the backpack into the crate

#### Scenario: Withdraw from crate
- **WHEN** the player opens a crate and takes planks
- **THEN** the planks move into the backpack, up to the available space

### Requirement: Dropping items
The player SHALL be able to drop a stack from the backpack onto the ground as a pick-up-able item pile.

#### Scenario: Drop stack
- **WHEN** the player drops a stack of 10 stones
- **THEN** a pile of 10 stones appears beside the character and can be picked up again

### Requirement: Buildings take what they need
Pressing E at a building that needs particular items SHALL hand over every item it needs from anywhere in the backpack, whichever slot is highlighted, and leave everything else. Such buildings are a blueprint, a sawmill (logs) and a forester's hut (saplings).

#### Scenario: Blueprint takes its materials
- **WHEN** a cottage blueprint still needs planks and stone, and the highlighted slot holds logs while other slots hold planks and stone
- **THEN** pressing E hands over the planks and stone, and the logs stay in the backpack
