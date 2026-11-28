# Spec Delta

## MODIFIED Requirements

### Requirement: Storage crates
Storage crates SHALL be buildable. Each crate holds items in its own slots, and players and couriers can deposit into or withdraw from it. Pressing E at a crate SHALL deposit the highlighted backpack slot. If that slot is empty, it deposits the item most recently picked up. With nothing to deposit, it opens the crate.

#### Scenario: Deposit into crate
- **WHEN** the player's highlighted slot holds logs and they interact with a crate
- **THEN** the logs move from the backpack into the crate

#### Scenario: Withdraw from crate
- **WHEN** the player opens a crate and takes planks
- **THEN** the planks move into the backpack, up to the available space

## ADDED Requirements

### Requirement: Buildings take what they need
Pressing E at a building that needs particular items SHALL hand over every item it needs from anywhere in the backpack, whichever slot is highlighted, and leave everything else. Such buildings are a blueprint, a sawmill (logs) and a forester's hut (saplings).

#### Scenario: Blueprint takes its materials
- **WHEN** a cottage blueprint still needs planks and stone, and the highlighted slot holds logs while other slots hold planks and stone
- **THEN** pressing E hands over the planks and stone, and the logs stay in the backpack
