# Tasks

## 1. Save format 4 and the new types

- [x] 1.1 Extend the types (design, Decisions 1–4 and 9):
  - `ItemKind` gains the six new items, with prices in `ITEMS` and `VISITOR_MENU`.
  - `WorkRole` gains `farmer`, `baker` and `crafter`.
  - `BuildingType` gains the eight new buildings, and `BuildingEntity` gains `recipe`.
  - Add `VisitorEntity` and `GameState.visitors`.
  - Town rules gain `maxVisitors` and `keepLevel`.
  - `formatVersion` becomes 4.
  - `newGame` sets the new defaults, and new stalls tick plank plus the menu.

  Verify that `npx tsc -b` passes and that a new town's state has the new fields.
- [x] 1.2 Add `migrateV3` and `MIGRATIONS[3]`, with a safety copy of the version 3 text (design, Decision 9). Verify with migrate tests on `fixtures/starter.v3.json`:
  - buildings, residents and coins are unchanged
  - stalls tick bread
  - `visitors` and the rules are present
  - a version 1 and a version 2 fixture both reach version 4 in one load
  - a version 4 town round-trips

## 2. Recipe workplaces

- [x] 2.1 Add `src/sim/features/recipes.ts`:
  - the recipe table with gates
  - `BuildingDef.recipes` and the eight building definitions (Decision 3)
  - system 52 making goods only while worked, with inputs held and room in the output
  - a `setRecipe` command (checks the building, the recipe and the gate)

  Verify with `recipes.test.ts`:
  - a bakery bakes bread from wheat only while worked
  - a field grows wheat with a farmer
  - the apple-pie gate is enforced
  - switching recipe changes what is made
- [x] 2.2 Plug recipe buildings into `stock.ts` (source, held, take, room, give), `deliveries.ts` (input needs up to 20, outputs stored at 10) and `workplaces.ts` (role workloads and perWorker). New roles station at work in `workers.ts`. Verify with tests:
  - a staffed bakery posts wheat deliveries
  - a courier carries wheat from a field to the bakery and bread to a crate
  - a field hires one farmer
  - switching a workshop's recipe changes its posted needs

## 3. Reward buildings and abilities

- [x] 3.1 Rewards and unlocks:
  - Add `unlock: 'reward'`, the `building` tier-reward kind and `isBuildingUnlocked`.
  - Replace the nine "change 2" rows in `TIERS` with real rewards: abilities `eveningHours`, `autoSell` and `fasterRegrowth`, and the six buildings.
  - Use `isBuildingUnlocked` wherever placement or the menu checks unlocks.
  - Allow one shuttle stop and one train station per town.

  Verify with tests:
  - a warehouse is refused below Industry 4 with its unlock label, and placeable at 4
  - a second shuttle stop is refused
  - those rows give no placeholder gift
  - a migrated town past Tourism 4 can place a shuttle stop
- [x] 3.2 Ship the remaining rewards:
  - family house (home for 3) and warehouse (48 slots, counted as storage)
  - faster regrowth (doubled stump growth on owned land only)
  - evening hours: `isWorkdayFor` with a lamp within 4 tiles, used by duty and the worker night check

  Verify with tests for each scenario in the town-progression delta.

## 4. Visitors

- [x] 4.1 Stall selling:
  - Add `effectiveSells` (ticked items, plus surplus over `keepLevel` with Auto-sell) and use it in `needsOf`, `roomAt`, `heldAt`/`unsold` and the keeper's market sale.
  - The market sale skips menu items, and menu-item needs are posted only when the town holds that item.
  - Add `sellToVisitor` at the tourist price.

  Verify with economy and deliveries tests:
  - a ticked bread stack is not sold to the market
  - no bread delivery is posted before any bread exists
  - surplus logs are sold down to the keep level with Auto-sell, and not without it
  - a lantern sells to a visitor for 21
- [x] 4.2 Add `src/sim/gateways.ts` (road, shuttle stop and train station gateways, and the square fallback with no road) and `src/sim/features/visitors.ts`:
  - visiting hours
  - arrivals per gateway with the Tourism-tier interval, jitter, the cap and 0 = off
  - the train group
  - wants from the makeable menu
  - the steps: toSquare, shop, rest, leave
  - the safety limit
  - events and stats; day counters for the Town panel

  Verify with `visitors.test.ts` for every visitors-spec scenario, including determinism across two runs with the same seed and nothing left in town at night.
- [x] 4.3 Bars and goals:
  - Add the Tourism activity sources and the new buildings' bar values.
  - Add the Notebook goals "Bake 10 bread" and "Welcome 10 visitors" in the specified place.
  - Add the `setTownSetting` keys `maxVisitors` and `keepLevel` with range checks.

  Verify with progression, notebook and settings tests (a served visitor raises Tourism more than a sightseer; out-of-range values are rejected).

## 5. Balance and performance

- [x] 5.1 Extend `balance.test.ts`:
  - the 40-minute session still keeps every bar in its band
  - Tourism now gets most of its points from visitors
  - a starter town that builds a field and a bakery serves visitors by day 2

  Retune the numbers in `tuning.ts` and the design if needed. Verify with `npx vitest run src/sim/balance.test.ts`.
- [x] 5.2 Perf check: a town with 20 visitors and 10 residents runs a real minute of play (1,200 ticks) in under 3 s headless. Verify with a timed test.

## 6. Rendering and UI (implementer agents)

- [x] 6.1 Rendering:
  - visitors (unused Mini Characters models, a bag once they've bought, a mood bubble on leaving)
  - visuals for the eight new buildings: field and orchard growth stages from `progress`, and the station
  - item icons for the new items
  - a lineup-scene row for every new model

  Verify with a lineup screenshot and an in-game screenshot of visitors shopping.
- [x] 6.2 Panels and HUD:
  - the generic recipe Manage panel (recipe picker, inputs and outputs, progress, staff)
  - build-menu entries with reward locks and the one-per-town message
  - Settings controls for Most visitors at once and the keep level (hidden until Auto-sell)
  - the Town panel visitors line
  - tips (first visitor, first sad visitor naming the item, first recipe workplace)
  - tracking resolvers for the two goals
  - audio cues for visitor arrival, purchase and the train

  Verify that `npx tsc -b`, `npx eslint .` and the UI unit tests pass.

## 7. Integration

- [x] 7.1 Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, and verify that all pass.
- [x] 7.2 Browser playtest. Verify with screenshots that the console shows no errors and that each of these works:
  - a new starter town: build a wheat field and a bakery, tick bread, and watch visitors arrive, buy bread and leave happy
  - a sad visitor with its tip
  - the recipe panel switching a recipe
  - with `cozyDev.raiseBar`, place a shuttle stop and a warehouse, and see the warehouse locked before its tier
  - Settings at 0 visitors
  - import the version 3 fixture
- [x] 7.3 Update `README.md` (visitors, gateways, the new buildings and chains, the new settings) and the design's balance numbers. Verify that the README describes what the game does after this change.

## Workflow follow-up

- Run `/code-review` on the branch and fix its findings before archiving.
- Archive the change, syncing all eight capabilities' specs, then merge `feat/visitors-and-chains` into `main`. Don't push.
