# Spec Delta

## MODIFIED Requirements

### Requirement: Market stall instant sale
When the player deposits goods at a market stall, it SHALL immediately convert them into coins at each item's fixed price, with a coin-pop effect and sound. The stall sells the highlighted backpack slot. If that slot is empty or unsellable, it sells the item most recently picked up.

#### Scenario: Sell planks
- **WHEN** the player deposits 10 planks at a market stall and planks sell for 3 coins each
- **THEN** 30 coins are added at once and the coin-pop feedback plays

#### Scenario: Highlighted slot decides
- **WHEN** the player's highlighted slot holds stone and another slot holds planks
- **THEN** pressing E at the stall sells the stone, not the planks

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
