# economy Specification

## Purpose

Coins, the town's only currency, and the market stall where goods are sold for them, by the player or by its keeper.

## Requirements

### Requirement: Single coin currency
The town SHALL have one shared coin balance. Coins are earned by selling goods and from Notebook rewards. They are spent on land and on building costs that call for coins.

#### Scenario: Balance shared by the town
- **WHEN** coins are earned from any source
- **THEN** the town's single coin balance increases

### Requirement: Market stall instant sale
When the player deposits goods at a market stall, it SHALL immediately convert them into coins at each item's fixed price, with a coin-pop effect and sound. The stall sells the highlighted backpack slot. If that slot is empty or unsellable, it sells the item most recently picked up.

#### Scenario: Sell planks
- **WHEN** the player deposits 10 planks at a market stall and planks sell for 3 coins each
- **THEN** 30 coins are added at once and the coin-pop feedback plays

#### Scenario: Highlighted slot decides
- **WHEN** the player's highlighted slot holds stone and another slot holds planks
- **THEN** pressing E at the stall sells the stone, not the planks

### Requirement: Sell prices reward processing
Processed goods SHALL sell for more coins per log used than raw logs. Crafted decorations SHALL sell for more than the planks they consume.

#### Scenario: Processing pays
- **WHEN** comparing selling one log with selling the planks that one log produces
- **THEN** the planks earn more coins

### Requirement: Staffed stall sells automatically
A market stall SHALL sell the items ticked in its Manage panel. Planks are ticked by default. While it has a keeper on duty, it posts deliveries to keep those items in stock and sells them with no player action needed.

#### Scenario: Unattended sale
- **WHEN** planks are ticked, a keeper is on duty, and a courier delivers planks to the stall while the player is elsewhere
- **THEN** the planks are sold and coins are added

#### Scenario: Unticked items stay put
- **WHEN** stone is not ticked and a crate holds stone
- **THEN** the stall posts no delivery for stone

#### Scenario: Unticking stock hands it back
- **WHEN** the stall holds logs and the player unticks logs
- **THEN** the stall posts a delivery to take the logs to storage, and keeps every item that is still ticked
