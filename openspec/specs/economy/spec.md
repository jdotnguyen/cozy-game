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
A market stall SHALL sell the items ticked in its Manage panel. Planks and every visitor-menu item (bread, apple pie, birdhouses, lanterns, flower pots) are ticked by default. While it has a keeper on duty, it posts deliveries to keep those items in stock and sells them with no player action needed: visitor-menu items to visitors only, everything else to the market at its plain price. A stall SHALL ask for a visitor-menu item only once the town holds some.

#### Scenario: Unattended sale
- **WHEN** planks are ticked, a keeper is on duty, and a courier delivers planks to the stall while the player is elsewhere
- **THEN** the planks are sold and coins are added

#### Scenario: Unticked items stay put
- **WHEN** stone is not ticked and a crate holds stone
- **THEN** the stall posts no delivery for stone

#### Scenario: Unticking stock hands it back
- **WHEN** the stall holds logs and the player unticks logs
- **THEN** the stall posts a delivery to take the logs to storage, and keeps every item that is still ticked

#### Scenario: Bread waits for visitors
- **WHEN** a staffed stall holds bread and no visitor is shopping
- **THEN** the bread stays in stock until a visitor buys it

#### Scenario: No bakery yet
- **WHEN** bread is ticked but the town holds no bread anywhere
- **THEN** the stall posts no delivery for bread

### Requirement: Tourist price
Visitors SHALL pay half as much again as an item's plain price, rounded up. The player's own sale with E at a stall SHALL still pay the plain price.

#### Scenario: Lantern
- **WHEN** a visitor buys a lantern, whose plain price is 14
- **THEN** the town earns 21 coins
