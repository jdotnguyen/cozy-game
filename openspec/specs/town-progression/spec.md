# town-progression Specification

## Purpose
Measures how the town grows in six directions, rewards each step with decorations or new abilities, and sums it all into a town level. Progress only ever goes up.

## Requirements

### Requirement: Six town bars
The town SHALL have six bars: Comfort, Commerce, Nature, Industry, Culture and Tourism. Each bar's value SHALL come from what the town has (buildings, decorations, floor tiles) and what it has done (sales, planks sawn, trees planted, crafts, requests). Every building, decoration and floor tile SHALL add to at least one bar.

#### Scenario: Building a cottage
- **WHEN** a cottage is completed
- **THEN** the Comfort bar rises by the cottage's Comfort value

#### Scenario: Each bar has its sources
- **WHEN** the town gains homes, sales, planted trees, sawn planks, crafted decorations and road tiles
- **THEN** respectively Comfort, Commerce, Nature, Industry, Culture and Tourism rise

#### Scenario: Sales raise Commerce
- **WHEN** the town earns 100 coins from sales
- **THEN** Commerce rises, whether the player or a keeper made the sales

### Requirement: Bars never drop
Each bar's score SHALL be the highest value it has ever reached. Removing or moving things SHALL never lower a score. Rebuilding something already counted SHALL NOT raise it again.

#### Scenario: Pick up a bench
- **WHEN** the player picks up a bench that added 5 Comfort
- **THEN** the Comfort score stays the same

#### Scenario: No farming
- **WHEN** the player removes a bench and places it again
- **THEN** the Comfort score ends where it was before the bench was removed

### Requirement: Ten tiers per bar
Each bar SHALL have 10 tiers at rising score thresholds. Reaching a tier SHALL give that tier's reward at once:
- odd tiers: a themed decoration set
- even tiers: an ability or building, preferring automations and quality-of-life
- tier 10: a headline unlock plus a landmark

A tier SHALL be rewarded only once.

#### Scenario: Tier reached
- **WHEN** Nature reaches its tier 1 threshold
- **THEN** a card says which decoration set is now in the build menu, and the set can be placed

### Requirement: Placeholder rewards
A tier whose reward isn't available yet SHALL give a coin gift instead, and say what is coming. When a later version adds that reward, towns that already reached the tier SHALL get it without reaching the tier again.

#### Scenario: Later reward
- **WHEN** Tourism reaches tier 7, whose harbour set doesn't exist yet
- **THEN** the town gets the tier's coin gift, and the card says the harbour set is coming

#### Scenario: Reward shipped later
- **WHEN** a town that reached Tourism tier 4 before shuttle stops existed is loaded in a version that has them
- **THEN** the shuttle stop is in its build menu at once, with no new gift or celebration

### Requirement: Tier 1 in the first session
Tier 1 of every bar SHALL be reachable in a first session of normal play: following the Notebook from a new starter town for about 40 minutes.

#### Scenario: Scripted first session
- **WHEN** a starter town is played by following the first Notebook goals for 40 in-game minutes
- **THEN** every bar has reached tier 1

### Requirement: Goals boost their bar
Every Notebook goal SHALL belong to one bar. Claiming its reward SHALL add a fixed boost to that bar, as well as its coins.

#### Scenario: Claim a goal
- **WHEN** the player claims "Sell 10 planks", a Commerce goal
- **THEN** Commerce rises by the goal's boost

### Requirement: Tier ability: faster paths
From Comfort tier 2, paths and the road SHALL make walking even faster for the player and residents.

#### Scenario: Faster on paths
- **WHEN** Comfort reaches tier 2
- **THEN** walking on a path is faster than it was before

### Requirement: Tier ability: manage from anywhere
From Commerce tier 2, the player SHALL be able to open any workplace's Manage panel from the jobs board without walking to it.

#### Scenario: Manage from the board
- **WHEN** Commerce is at tier 2 and the player clicks the sawmill on the jobs board
- **THEN** the sawmill's Manage panel opens wherever the player stands

### Requirement: Tier ability: planting brush
From Nature tier 2, build mode SHALL offer a planting brush. It plants a sapling from the backpack on each painted grass tile that is free and owned. Tiles it can't plant SHALL be skipped and saplings SHALL be kept.

#### Scenario: Plant a row
- **WHEN** the player with 5 saplings paints 5 free grass tiles with the brush
- **THEN** 5 young trees appear and the saplings leave the backpack

### Requirement: Tier ability: auto-pickup
From Industry tier 2, walking over a dropped pile SHALL pick it up when the backpack has room, as if the player pressed E.

#### Scenario: Walk over logs
- **WHEN** the player walks over a pile of 3 logs with room in the backpack
- **THEN** the logs move to the backpack

### Requirement: Tier ability: copy building
From Culture tier 2, pressing C while facing or hovering a placed building SHALL enter build mode with that building selected, as if chosen from the menu.

#### Scenario: Copy a lamp
- **WHEN** the player presses C facing a lamp
- **THEN** build mode opens placing a lamp, at the lamp's rotation

### Requirement: Tier ability: quick travel
From Tourism tier 2, pressing H or the Town panel's "Go to the square" button SHALL move the player to the Town Square at once.

#### Scenario: Home in one step
- **WHEN** Tourism is at tier 2 and the player presses H far from the square
- **THEN** the player stands at the square

### Requirement: Town level
The town SHALL have a level from 1 to 10 based on the total number of tiers reached across all bars. The levels are named Hamlet, Village, Large Village, Small Town, Market Town, Town, Large Town, Small City, City and Cozy Capital. Levels SHALL never drop and SHALL unlock nothing.

#### Scenario: Level up
- **WHEN** the total of tiers reached passes the threshold for level 2
- **THEN** the town becomes a Village

### Requirement: Level-up celebration
Each level-up SHALL give a coin gift and a celebration:
- a jingle
- a card with the new rank name
- visible residents cheering for a few seconds

#### Scenario: Celebrate
- **WHEN** the town reaches level 3
- **THEN** the jingle plays, a card announces "Large Village" and its gift, and residents in view cheer

### Requirement: Endless stars
After level 10, further progress SHALL earn stars with no limit. Each star gives a coin gift and a small celebration.

#### Scenario: First star
- **WHEN** a Cozy Capital keeps growing past the next star step
- **THEN** it earns a star and its gift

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
