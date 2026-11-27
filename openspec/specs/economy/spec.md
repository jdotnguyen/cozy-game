# economy Specification

## Purpose

Coins, the slice's only currency, and the market stall where goods are sold for them.

## Requirements

### Requirement: Single coin currency
The town SHALL have one shared coin balance. Coins are earned by selling goods and from Notebook rewards. They are spent on land and on building costs that call for coins.

#### Scenario: Balance shared by the town
- **WHEN** coins are earned from any source
- **THEN** the town's single coin balance increases

### Requirement: Market stall instant sale
Depositing sellable goods into a market stall SHALL immediately convert them into coins at each item's fixed price, with a coin-pop effect and sound.

#### Scenario: Sell planks
- **WHEN** the player deposits 10 planks at a market stall and planks sell for 3 coins each
- **THEN** 30 coins are added at once and the coin-pop feedback plays

### Requirement: Sell prices reward processing
Processed goods SHALL sell for more coins per log used than raw logs. Crafted decorations SHALL sell for more than the planks they consume.

#### Scenario: Processing pays
- **WHEN** comparing selling one log with selling the planks that one log produces
- **THEN** the planks earn more coins

### Requirement: Staffed stall sells automatically
A market stall with an assigned worker SHALL sell goods that couriers deliver into its stock, with no player action needed.

#### Scenario: Unattended sale
- **WHEN** a courier delivers planks to a staffed stall while the player is elsewhere
- **THEN** the planks are sold and coins are added
