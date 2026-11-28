# Design

## Context

See proposal.md for why. The current state:

- **Production** is hard-coded per building. The sawmill keeps its own `logsIn`/`planksOut`; the forester's hut uses `out`; the carpentry bench crafts for the player. `stock.ts` (`isSource`, `heldAt`, `takeFrom`, `roomAt`, `giveTo`) and `deliveries.ts` (`needsOf`, `storableOutputs`) switch on building type.
- **Stalls**: a staffed stall's keeper (system 55) sells a whole ticked stack to an invisible market every `workerActionTicks` (1.2 s). The player can also sell anything priced with E. `earned:sales` counts both.
- **Workers**: sawyers and keepers "station" at their workplace (`workers.ts` `plan`); foresters chop and plant; couriers carry. Duty is `isWorkday(s)` (dawn to dusk) plus being in reach (`duty.ts`).
- **Tiers**: `tiers.ts` has the six bars' reward rows. Nine rows are `later(..., 'change 2')` placeholders that give `20 × tier` coins. Abilities are derived from `progress.best` (`hasAbility`), so a reward that ships later reaches towns already past its tier.
- **Road**: every town has a Town Square and usually a road from a map-edge entry tile (`town.roadEntry`). New residents arrive along it (`spawnResident`, `at: 'road'`).
- **Saves**: format 3. `MIGRATIONS[n]` upgrades from version n, keeping a safety copy.

## Goals / Non-Goals

**Goals:**

- One recipe model that new workplaces share, without touching the sawmill, forester's hut or carpentry bench.
- Visitors that are cheap enough to have 20 at once. They are deterministic, saved like everything else, and use the existing pathfinding.
- Every "change 2" tier reward becomes real. Towns already past those tiers get them on load.

**Non-Goals:**

- Re-plumbing the sawmill or carpentry onto recipes (a later clean-up).
- Visitor needs beyond shopping and resting: hunger, hotels, overnight stays.
- Trains or shuttles as moving vehicles. Arrivals are announced by a sound and a group of people, not an animated train.
- A UI restyle. `ui-foundation` comes after this change and restyles these panels with the rest.

## Decisions

### 1. Items and the visitor menu

New items and their plain prices:

| Item | Price |
|---|---|
| wheat | 1 |
| bread | 5 |
| apple | 2 |
| applePie | 12 |
| lantern | 14 |
| flowerPot | 10 |

The **visitor menu** is `bread`, `applePie`, `birdhouse`, `lantern` and `flowerPot`. These are things a visitor might want.

- **Selling menu items.** A keeper never sells menu items to the invisible market; they are kept for visitors. Visitors pay the **tourist price**, `ceil(price × 1.5)`.
- **Everything else** (planks, logs, stone, benches, fences) keeps going to the market at the plain price, exactly as today. Existing balance is untouched.
- **The player's E-sale** still sells anything priced, at the plain price.

**Why:**
- If menu goods also went to the market, a keeper would sell each stack within 1.2 s and visitors would never find stock.
- A separate tourist price makes visitors worth attracting.

**Alternatives considered:**
- Slowing the market. That is a balance change to every existing town.
- Replacing the market entirely. That breaks the economy tests and change 1's "unattended sale" spec.

### 2. Recipe workplaces

`BuildingDef.recipes?: RecipeId[]`: the first recipe is the default, and the Manage panel switches between them. `BuildingEntity.recipe: RecipeId | null` holds the choice. Inputs wait in `storage` and outputs in `out`.

| Recipe | In | Out | Time | Gate |
|---|---|---|---|---|
| wheat | | 3 wheat | 30 s | |
| apples | | 3 apple | 40 s | |
| bread | 2 wheat | 1 bread | 6 s | |
| applePie | 2 apple, 1 wheat | 1 applePie | 10 s | Orchards reward (Nature 6) |
| lantern | 2 plank, 2 stone | 1 lantern | 8 s | |
| flowerPot | 3 stone, 1 sapling | 1 flowerPot | 6 s | |
| birdhouse | 4 plank | 1 birdhouse | 6 s | |

**System 52 (recipes), every tick.** For each building with a recipe whose gate is met:
- It runs while its `out` has room for the outputs, its `storage` holds the inputs, and it is worked (staff on duty or a player in reach, as for the sawmill).
- `progress` counts up; at the recipe time it consumes the inputs and adds the outputs.
- It records `made:<item>` and adds to `today`.
- Grow recipes (wheat, apples) have no inputs, so a farmer standing at the field is what grows it.

**Stock rules** (`stock.ts`) for a recipe building:
- `isSource`: yes.
- `heldAt` and `takeFrom`: read the `out` slots.
- `roomAt`: only the current recipe's inputs, up to `recipeInputTarget` (20) each.
- `giveTo`: adds to `storage`.

**Deliveries** (`deliveries.ts`):
- `needsOf` asks for each input up to 20.
- `storableOutputs` lists the `out` items, stored at 10.
- Couriers bring wheat from fields to the bakery and take bread to storage or stalls, through the existing queue.

**Roles.** New roles `farmer`, `baker` and `crafter` all "station" at their workplace, like sawyers.

| Role | Workload | perWorker |
|---|---|---|
| farmer | 1 while `out` has room | 1 (so a field wants 1 farmer) |
| baker, crafter | inputs held plus inputs available in town, capped at 40 | 10 |

**Alternative considered:** generalising the sawmill too. Rejected for now, because it is risky churn in tested code and adds nothing for players.

### 3. New buildings

| Type | Size | Cost | Unlock | Role / use | Bars |
|---|---|---|---|---|---|
| wheatField | 3×3 | 6 plank | first sale | farmer ×1, wheat | Nature 3, Industry 3 |
| bakery | 2×2 | 14 plank, 4 stone | first sale | baker ×1, bread / applePie | Commerce 6, Industry 2 |
| orchard | 3×3 | 8 plank, 4 sapling | Nature 6 | farmer ×1, apples | Nature 8 |
| craftWorkshop | 3×2 | 16 plank, 6 stone | Culture 6 | crafter ×2, lantern / flowerPot / birdhouse | Culture 8, Industry 4 |
| familyHouse | 4×4 | 40 plank, 12 stone | Comfort 4 | home for 3 | Comfort 20 |
| warehouse | 4×3 | 30 plank, 10 stone | Industry 4 | 48 storage slots | Industry 10 |
| shuttleStop | 2×1 | 6 plank, 4 stone | Tourism 4 | gateway (one per town) | Tourism 15 |
| trainStation | 5×3 | 50 plank, 20 stone | Tourism 6 | gateway (one per town) | Tourism 30 |

**`unlock: 'reward'` is a new unlock kind.**
- A reward building is unlocked when the town holds its tier.
- `isBuildingUnlocked(s, type)` replaces direct `unlockedBuildings` checks.
- The build menu shows locked reward buildings with "Unlocks at Tourism tier 4", as decoration sets do.

**Tier rewards.** `TierReward` gains `{ kind: 'building'; type }`. `AbilityId` gains `eveningHours`, `autoSell` and `fasterRegrowth`. The nine "change 2" rows become real rewards, so their placeholder gifts stop. Towns that already received a gift keep it.

**Gateways are one per town.** Placing a second shuttle stop or train station is refused with "The town already has a shuttle stop".

### 4. Visitors

A new entity:

```ts
interface VisitorEntity {
  id; kind: 'visitor'; x; z; facing
  look: number                    // which character model
  gateway: string                 // 'road' or the gateway building's id
  wants: ItemKind[]; bought: ItemKind[]; missed: ItemKind[]
  arrived: number                 // tick
  step: 'toSquare' | 'shop' | 'rest' | 'leave'
  task: VisitorTask               // walk (path), act (ticks, stallId?), wait (ticks)
}
```

**Gateways** (`gateways.ts`):
- `road`: the road's map-edge entry tile, or a Town Square approach tile when the town has no road.
- Each shuttle stop and train station: its approach tile.

**Visiting hours:**
- Arrivals run from `dawnAt + 0.02` to `duskAt − 0.04`.
- With Evening hours, they run until `duskAt + 2/24`.
- When the hours end, every visitor still in town heads out.

**Arrivals (system 75, once a second):**
- Each gateway has `visitors.next[key]`. When the tick passes it, it is visiting hours and fewer than `rules.maxVisitors` are in town, one visitor arrives.
- The next arrival is `visitorIntervalSecs / (1 + 0.15 × Tourism tier)` later, with ±20% jitter from the sim RNG. `visitorIntervalSecs` is 35.
- The train station instead brings a group of 4 every 3 in-game hours, still capped.
- `maxVisitors = 0` turns visitors off.

**Wants:**
- 60% of visitors want 1 thing and 40% want 2, drawn with the sim RNG from the menu items the town can make.
- "Can make" means the item's producer building is unlocked and its recipe gate is met; the birdhouse counts with a carpentry bench or a craft workshop.
- A visitor with nothing available just sightsees.

**Steps:**
1. **toSquare:** walk to the Town Square.
2. **shop:** for each want, find the nearest staffed stall (keeper on duty) that sells it and has it in stock, walk there and buy one.
   - Buying takes `workerActionTicks`, earns the tourist price, and records `sold:<item>`, `earned:sales` and the stall's `today`.
   - If no stall has the item, it goes into `missed`.
3. **rest:** walk to the nearest bench, lamp or decoration piece within 5 tiles of the square (else a square tile), and wait 6 s.
4. **leave:** walk back to the arrival gateway, then despawn.
   - A visitor who can't reach a step skips it.
   - One who can't reach any gateway despawns where it stands after 3 in-game hours (the safety limit).

**Events and stats:**
- On arrival: emits `visitorArrived` and records `visitors`.
- On leaving: emits `visitorLeft { mood, missed }` and records `visitorsServed` if they bought anything, plus `missed:<item>` for each miss.
- `mood` is `happy` (bought everything wanted), `ok` (bought some), `sad` (wanted something and bought nothing) or `sightseer`.

**State:** `GameState.visitors = { next: Record<string, number>; day: number; today: number; servedToday: number }`. The day counters reset on the day rollover, for the Town panel.

Visitors don't block walking, as residents don't.

**Pathfinding cost:** one A* per step, about 4 per visitor visit. At 20 visitors that is under a search a second on average; residents already do more.

### 5. Stall selling

`effectiveSells(s, stall)` replaces direct uses of `stall.sells` in `needsOf`, `roomAt`, `heldAt` / `unsold` and the keeper's market sale.

- **What it returns:** the ticked items, plus, with Auto-sell surplus, every priced item (menu or not) whose stock in storage buildings is above `rules.keepLevel`.
- **Surplus deliveries:** a surplus item's need is `min(stallStockTarget, surplus)`.
- **Who sells what:**
  - The keeper's market sale skips menu items.
  - Visitors buy only menu items that the stall sells (ticked, or surplus).
  - So surplus logs go to the market, and surplus lanterns wait for visitors.
- **The auto-sell list holds while goods are moving.** An item stays on a stall's list while storage still has surplus, while the stall holds some it wasn't ticked for, or while a delivery of it to that stall is under way. Otherwise the goods a courier lifts out of storage would stop counting as surplus, and be carried straight back (review fix).
- **Menu items need supply.** `needsOf` posts a menu-item need only when some source in town holds that item. This stops stalls posting deliveries for bread before there is a bakery, which would fill the jobs board with jobs that can't be done.
- **Keepers stay for visitors.** A keeper's workload counts stock in units of 20, so a few loaves would never keep one on, and the morning rebalance would move them away. While a stall sells a visitor-menu item that it or the town holds, its workload is at least one keeper's worth (found by the balance test in task 5.1).
- **Patience at the stall.** Visitors head for a stall that employs a keeper, not only one whose keeper is standing there at that moment. At the stall they wait up to 10 s for the keeper to be on duty before giving up, because a keeper may have stepped away to carry something.
- **Ticked by default.** New stalls tick `plank` plus every menu item. Upgraded towns get the menu items ticked on their existing stalls.

### 6. Evening hours, faster regrowth

- **Evening hours.**
  - `isOpenFor(s, b)`: the workday, or, with Evening hours, until `duskAt + 2/24` for a workplace with a lamp or a Lamplight decoration within 4 tiles. The Manage panel and the card use it too.
  - `duty.onDutyAt` and the worker's night check (`plan`) use it for the resident's workplace.
  - Lamps already light up at dusk, so the open workplaces are the lit ones.
- **Faster regrowth:** a stump on owned land adds 2 to its regrowth counter per tick instead of 1, with the ability.

### 7. Settings

- Town rules gain `maxVisitors` (0–20, default 8) and `keepLevel` (10–99, default 40). Both are set by `setTownSetting`, with ranges validated as for the courier delay.
- The Settings "This town" tab shows Most visitors at once, and shows Auto-sell keep level only once the town has Auto-sell surplus.

### 8. Bars and goals

- **Tourism sources:** `visitors` adds 1 point per visitor and `visitorsServed` 1 more. Buildings add the values in Decision 3, so every building adds to a bar, as the spec requires.
- **Notebook goals:**
  - "Bake 10 bread": `made:bread`, Industry, small.
  - "Welcome 10 visitors": `visitors`, Tourism, small. Both new goals are small: the Notebook's coins now total 208, so its test bound rises from 5 to 6 land purchases.
  - Both go after "Have 4 residents working" and before "Build a townhouse".
- **Tracking:**
  - bakeBread: a bakery if built, else the Build button.
  - welcomeVisitors: the Town Square.

### 9. Save format 4

`migrateV3`:
- sets `formatVersion = 4`
- adds `visitors` (no visitors, next arrivals at the next whole second)
- adds the two rules at their defaults
- sets `recipe: null` on every building
- ticks the menu items on every stall, except birdhouses: an existing town may be keeping crafted birdhouses in storage for decorating or the request board, and ticking them would send couriers to empty them into stalls

Then `syncProgressQuietly` runs, so reward buildings and abilities from tiers already reached are available at once. A safety copy of the version 3 text is kept, as for earlier formats. `src/sim/fixtures/starter.v3.json` is a played version 3 starter town, captured before this change, for the upgrade tests.

### 10. UI and rendering (summary; the specs and tasks hold the details)

- **Visitors:** drawn with Mini Characters models not used by residents. Each carries a small bag icon once they've bought something. A mood bubble (😊 / 🙂 / 😞) shows for 3 s as they leave.
- **New buildings:** composite models.
  - Fields show wheat or apple-tree growth stages from `progress`.
  - The bakery and workshop use City Kit Commercial shopfronts.
  - The family house and warehouse use the Suburban and Industrial kits.
  - The station uses Train Kit pieces.
  - Every new model is checked in the lineup scene.
- **Recipe workplaces:** one generic Manage panel, with a recipe picker, input and output counts, progress, and the usual staff controls.
- **Other screens:** the build menu lists the new buildings with reward locks; the Town panel gets a "Visitors today: N, M served" line; Settings gets the two controls; item icons cover the new items.
- **Tips:** first visitor, first sad visitor ("A visitor wanted bread: keep a bakery busy and a stall stocked"), and first recipe workplace.

## Decisions made for the user's review

These are product calls made without the user, as authorised. Each is easy to change.

1. Visitors buy only menu goods (food and small crafts) at 1.5× price. Raw goods stay with the invisible market.
2. Menu goods are ticked on every stall by default, and a stall only asks couriers for them once some exist in town.
3. Wheat field and bakery unlock at the first sale, so a starter town can bake on day one.
4. Visitors come by day only (dawn to an hour before dusk). Evening hours extends that.
5. Arrival every ~35 s per gateway at Tourism tier 0, faster with each tier. At most 8 in town by default, set from 0 to 20.
6. The shuttle stop and train station are limited to one each per town.
7. The train is a sound and a group of 4 visitors every 3 in-game hours, with no animated train.
8. Building sizes, costs and bar values are as in Decision 3, tuned by the balance test.

## Risks / Trade-offs

- [Visitors could find nothing and leave sad all through the early game] → Starter towns can build a field and bakery from day one. The first sad visitor triggers a tip that says what they wanted. Sightseers still raise Tourism.
- [Tourism outgrows the other bars once visitors flow] → The 40-minute balance test gains Tourism bounds. Visitor points per head are tuned there.
- [Pathfinding load at 20 visitors] → Steps are few and only re-planned when the map changes. Visitors use the same A* budget as residents. A perf check is in the tasks.
- [Changing stall behaviour for birdhouses in existing towns: they are now kept for visitors] → Documented in the economy spec delta. Birdhouses are rare (crafted by hand), and visitors pay more for them.
- [Merge friction with ui-foundation] → New panels use the existing shared classes only, with no new inline styles, so the restyle covers them.

## Migration Plan

Format 4, with the upgrade in Decision 9 and a safety copy. Rollback is reverting the branch. Version 4 saves would then fail to load, with the existing "newer version" message.
