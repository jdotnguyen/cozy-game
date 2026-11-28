# decorations Specification

## Purpose
Lets the player dress up the town with themed sets of decorations made from the Kenney packs, unlocked by the town bars and bought with coins.

## Requirements

### Requirement: Themed decoration sets
Decorations SHALL come in themed sets of 3–5 pieces. Each set belongs to one bar and is unlocked by one of that bar's odd tiers. Every piece SHALL use a Kenney model at the shared scale, and SHALL look right beside the existing buildings.

#### Scenario: Set unlocked
- **WHEN** Nature reaches tier 1
- **THEN** every piece of the Wildflowers set appears in the build menu's Decorations section

### Requirement: Bought with coins
Each decoration SHALL cost a small number of coins, paid when it is placed. It SHALL be placed at once (no blueprint or delivery). Placing one the player can't afford SHALL be rejected with a notice, and nothing changes.

#### Scenario: Place a piece
- **WHEN** the player with 30 coins places a 12-coin flower clump on free owned land
- **THEN** it appears there and the player has 18 coins

#### Scenario: Can't afford
- **WHEN** the player with 5 coins tries to place a 12-coin piece
- **THEN** it is rejected with "Not enough coins", and nothing changes

### Requirement: Decorations follow building placement rules
Decorations SHALL follow the same placement rules as buildings:
- owned land, not water, not on something else
- rotation with R
- the Move tool

Flat pieces (such as flowers) SHALL be walkable. Upright pieces SHALL block like a bench does.

#### Scenario: Walk through flowers
- **WHEN** a flower clump is placed on a tile between the player and a tree
- **THEN** the player can walk across that tile

### Requirement: Removing decorations refunds them
The Remove tool SHALL remove a decoration and refund its full cost. Because bars never drop, removing and re-placing SHALL never raise a bar.

#### Scenario: Refund
- **WHEN** the player removes a 12-coin flower clump
- **THEN** it disappears and the player gets 12 coins back

### Requirement: Decorations add to their bar
Each placed decoration SHALL add its value to its set's bar, and to a second bar only where its set says so.

#### Scenario: Statue for Culture
- **WHEN** the player places a statue from the Culture set
- **THEN** Culture rises by the statue's value
