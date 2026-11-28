# Proposal

## Why

The town makes things, but nobody comes to buy them. Stalls sell to an invisible market, Tourism has no real source, and wood is the only production chain. New-game progression also left nine tier rewards as coin-gift placeholders marked "change 2". This change brings visitors through gateways to shop at the stalls, and adds food and craft chains for them to buy. It also ships those nine rewards, so every tier up to 6 gives something real.

## What Changes

- **Visitors.**
  - People arrive by day through a gateway, walk to the Town Square, then shop at staffed stalls for one or two things they want.
  - They rest by a bench or decoration near the square, then leave the way they came.
  - They pay a tourist price (half as much again as the plain price).
  - A visitor who finds nothing they wanted says so as they leave.
  - Visitors and the visitors served raise Tourism; their spending raises Commerce.
- **Gateways.**
  - The road's map-edge entry is the first gateway.
  - The **shuttle stop** (Tourism tier 4) is a second gateway with its own stream of visitors.
  - The **train station** (Tourism tier 6) brings a group of visitors every few in-game hours.
- **Production chains on one recipe model.** A workplace can have recipes: inputs in, outputs out, worked by staff. Couriers bring the inputs and store the outputs through the existing delivery queue.
  - **Wheat field**: farmer, grows wheat.
  - **Bakery**: baker. Bread from wheat; apple pie from apples and wheat once orchards exist.
  - **Orchard** (Nature tier 6): farmer, grows apples.
  - **Craft workshop** (Culture tier 6): crafters make lanterns, flower pots and birdhouses for stalls to sell.
- **Other rewards shipped:**
  - **Family house** (Comfort tier 4): a home for 3.
  - **Evening hours** (Comfort tier 6): workplaces near a lamp keep working, and visitors keep coming, for 2 hours after dusk.
  - **Auto-sell surplus** (Commerce tier 4): stalls also sell anything the town stores above a keep level.
  - **Faster regrowth** (Nature tier 4): stumps on owned land regrow twice as fast.
  - **Warehouse** (Industry tier 4): storage with 48 slots.
- **Settings.** Two town settings:
  - Most visitors at once: 0–20, default 8. 0 turns visitors off.
  - Auto-sell keep level: 10–99, default 40. Shown once the town has Auto-sell surplus.
- **Notebook.** Two new goals: "Bake 10 bread" (Industry) and "Welcome 10 visitors" (Tourism).
- **Save format 4.** Version 3 towns upgrade with no visitors yet, default settings, and their reached tiers' new rewards available at once.

## Capabilities

### New Capabilities

- `visitors`: visitors arriving through gateways, shopping at stalls, resting and leaving, and the gateways themselves (road entry, shuttle stop, train station).
- `production-chains`: recipe workplaces (wheat field, bakery, orchard, craft workshop), their staff, inputs and outputs.

### Modified Capabilities

- `town-progression`:
  - Visitors become Tourism's main source.
  - The nine "change 2" rewards become real, with the shipped abilities (evening hours, auto-sell surplus, faster regrowth on owned land) and buildings (family house, warehouse, orchard, craft workshop, shuttle stop, train station).
- `deliveries`: recipe workplaces post deliveries for their inputs, and their outputs ask to be stored.
- `economy`: stalls sell to visitors at a tourist price. With Auto-sell surplus, stalls also sell stored surplus.
- `settings`: the two new town settings.
- `save-game`: format 4, and upgrading version 3 towns.
- `mayor-notebook`: the two new goals.

## Impact

- **Sim:**
  - new `features/visitors.ts`, `features/recipes.ts` and `gateways.ts`
  - changes to `buildings.ts`, `tuning.ts`, `types.ts`, `tiers.ts`, `stock.ts`, `deliveries.ts`, `workplaces.ts`, `workers.ts`, `duty.ts`, `trees.ts`, `economy.ts`, `progression.ts`, `notebook.ts`, `migrate.ts` and `newgame.ts`
- **Game and UI:**
  - rendering for visitors and the new buildings
  - a generic recipe panel
  - the build menu with reward locks
  - Settings controls, a Town panel visitors line, item icons, tips and audio cues
- **Assets:** model entries for the new buildings, crops and items. The packs already include crops (Nature Kit), food (Food Kit), shopfronts (City Kit Commercial) and the station (Train Kit).
- **Saves:** format 4 with a v3→v4 migration and a safety copy.
- **Depends on:** `new-game-progression` (merged) and `connected-paths`.
- **Ordering:** `ui-foundation` (planned separately) will restyle these new panels too. Building this change first means that restyle covers more screens.
