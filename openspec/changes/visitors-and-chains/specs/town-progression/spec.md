# Spec Delta

## MODIFIED Requirements

### Requirement: Placeholder rewards
A tier whose reward isn't available yet SHALL give a coin gift instead, and say what is coming. When a later version adds that reward, towns that already reached the tier SHALL get it without reaching the tier again.

#### Scenario: Later reward
- **WHEN** Tourism reaches tier 7, whose harbour set doesn't exist yet
- **THEN** the town gets the tier's coin gift, and the card says the harbour set is coming

#### Scenario: Reward shipped later
- **WHEN** a town that reached Tourism tier 4 before shuttle stops existed is loaded in a version that has them
- **THEN** the shuttle stop is in its build menu at once, with no new gift or celebration

## ADDED Requirements

### Requirement: Visitors raise Tourism
Tourism SHALL rise with each visitor who comes to the town, and more for each visitor who buys something.

#### Scenario: Served visitor
- **WHEN** a visitor arrives, buys bread and leaves
- **THEN** Tourism has risen more than it does for a visitor who bought nothing

### Requirement: Reward buildings
Some tiers SHALL unlock a building: the family house (Comfort tier 4, a home for 3), the warehouse (Industry tier 4, storage with 48 slots), the shuttle stop (Tourism tier 4), the orchard (Nature tier 6), the craft workshop (Culture tier 6) and the train station (Tourism tier 6). Before its tier, a reward building SHALL show in the build menu as locked, saying which tier unlocks it.

#### Scenario: Locked warehouse
- **WHEN** Industry is below tier 4
- **THEN** the warehouse shows as locked with "Unlocks at Industry tier 4", and can't be placed

#### Scenario: Family house
- **WHEN** a family house is completed
- **THEN** 3 residents move in over time, as for other homes

### Requirement: Tier ability: evening hours
From Comfort tier 6, workplaces with a lamp or a Lamplight decoration within 4 tiles SHALL keep working for 2 in-game hours after dusk, and visitors SHALL keep coming for those 2 hours.

#### Scenario: Lit bakery
- **WHEN** the town has evening hours and a bakery has a lamp beside it
- **THEN** its baker keeps baking for 2 hours after dusk, while a bakery without a lamp closes at dusk

### Requirement: Tier ability: auto-sell surplus
From Commerce tier 4, stalls SHALL also sell any priced item that the town stores above its keep level, without the player ticking it: raw goods to the market, and visitor-menu goods to visitors.

#### Scenario: Surplus logs
- **WHEN** the keep level is 40, storage holds 70 logs, logs aren't ticked and a staffed stall exists
- **THEN** couriers bring logs to the stall and they are sold, until storage is down to 40

### Requirement: Tier ability: faster regrowth
From Nature tier 4, stumps on owned land SHALL regrow twice as fast. Stumps outside the town's land regrow as before.

#### Scenario: Regrowth
- **WHEN** a tree on owned land is felled in a town with faster regrowth
- **THEN** its stump is a tree again in half the usual time
