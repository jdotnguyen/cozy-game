# Spec Delta

## MODIFIED Requirements

### Requirement: Multiple player entities supported
Game state SHALL model players as a collection keyed by player id. A town SHALL hold its host's player and any guests who have joined it, each with a name. Every per-player command SHALL address its player by id.

#### Scenario: Single-player session uses the player collection
- **WHEN** a new single-player town starts
- **THEN** state contains one player entry keyed by the local player id, and every per-player command addresses it by that id

#### Scenario: Two players act in one tick
- **WHEN** the host and a guest each chop a different tree in the same tick
- **THEN** both trees receive a chop, and each player's logs go to their own backpack

## ADDED Requirements

### Requirement: Players join and leave a running town
The simulation SHALL accept a join command, which adds a new player by the Town Square with an empty backpack and the given name and character, or brings an away player back. It SHALL accept a leave command, which marks a player as away. Neither SHALL stop or reset the town. The host's own player SHALL never be marked away.

#### Scenario: Join mid-day
- **WHEN** a join command for a new player "Sam" is applied at noon
- **THEN** Sam stands on a free tile by the Town Square with an empty backpack, and the time of day and everything else carry on

#### Scenario: Rejoin
- **WHEN** an away player with 12 logs is joined again
- **THEN** they are no longer away and still have 12 logs, where they were

### Requirement: Away players are out of the world
An away player SHALL NOT move, act, block movement or building, or count as near anything. Commands from an away player SHALL be rejected. Their backpack SHALL be kept unchanged.

#### Scenario: Build where an away player stood
- **WHEN** a player places a blueprint on the tile where an away player is standing
- **THEN** the blueprint is placed
