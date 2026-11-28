# Design

## Context

- **Workers today** (`src/sim/features/workers.ts`, about 620 lines): each resident has a `job` (chopper, planter, courier or stall keeper) with a painted `area` or a `from`/`to` route, learned through `demos` and `offer`. A task state machine (`idle`, `walk`, `act`, `nap`) drives it. A daily action cap (`DAILY_ACTION_CAP`) keeps quirks from lowering output.
- **Buildings** are one flat `BuildingEntity` shape, with every building's fields on every building (`storage`, `logsIn`, `planksOut`, `craft`, `residentId`, `keeperId`, `requests`). `BUILDINGS` in `buildings.ts` holds static definitions and unlock conditions.
- **Production:** the sawmill saws on its own (system 50). The stall keeper sells stock from the stall (system 55). The player sells instantly with E, falling back to planks, then logs, then stone when the highlighted slot can't be sold.
- **Commands** register through `on()`, systems through `system(order)`. All state is plain JSON, and iteration follows entity insertion order, which keeps it deterministic.
- **Saves** are `SaveFile { formatVersion: 1 }`. The `MIGRATIONS` table is keyed by the version it upgrades from and is empty.
- **Settings:** device preferences live in `src/game/settings.ts` (localStorage). Town options live in `WorldSettings` inside `GameState.settings`.
- **UI:** the in-world panels (`Panels.tsx`) open on E through an `openPanel` event. The hint card (`hints.ts` and `WorldHints.tsx`) describes what E will do. `WorkerTools.tsx` and two `ToolMode`s (`area`, `route`) exist only for work areas and routes.

The proposal covers why; the specs cover required behaviour.

## Goals / Non-Goals

**Goals:**
- One workplace model that the starter town (1b), visitors and supply chains (2) and co-op (3) extend by adding workplace types and delivery rules, not new systems.
- Everything stays deterministic and command-driven, so co-op can host it unchanged.
- Upgrade version 1 towns without losing anything.

**Non-Goals:**
- Visitors, customer demand, menus or ingredients (change 2). In this change, the stall's demand is its ticked stock waiting to be sold.
- Levels, bars or tips (change 1b).
- A max-visitors setting (change 2).
- Animations beyond what the Mini Characters already provide: work and walk reuse the existing clips.

## Decisions

### 1. State model

| Where | Removed | Added |
|---|---|---|
| `ResidentEntity` | `job`, `offer`, `demos` | `workplaceId: EntityId \| null`, `pinned: boolean`, `hiredAt: number` (tick), `joblessSince: number` (tick), `deliveryId: string \| null`, `atHome: boolean` |
| `BuildingEntity` | `residentId`, `keeperId` | `homeOf: EntityId[]` (residents living here), `staff: EntityId[]`, `staffLimit: number`, `workload: number` (smoothed), `out: Slots` (forester's hut output store), `sells: ItemKind[]` (stall), `today: number`, `yesterday: number` |
| `GameState` | `unlockedJobs` | `vacancies: Vacancy[]`, `deliveries: Delivery[]`, `nextJobId: number`, `town: { squareId: EntityId \| null; roadEntry: number \| null }` |
| `WorldSettings` | | `rules: { courierFallbackSecs: number; morningRebalance: boolean }` |
| `GameState.formatVersion` | `1` | `2` |
| `Floor` | | `Road = 3` |

```ts
interface Vacancy { id: string; workplaceId: EntityId; posted: number }
interface Delivery {
  id: string; item: ItemKind; qty: number         // qty <= courier carry
  from: EntityId | null                           // null: chosen at claim (supply jobs)
  to: EntityId | null                             // null: chosen at claim (store jobs)
  posted: number
  claim: { by: EntityId; from: EntityId; to: EntityId } | null
}
```

- **Fields on every building:** new fields go on every building, keeping the existing pattern.
- **Filled vacancies are not stored.** A filled slot is a `staff` entry, so the jobs board shows staff plus open vacancies.
- **`today` and `yesterday`** hold one figure per workplace (trees felled, planks sawn, coins taken or deliveries made). They roll over at the start of each in-game day.

### 2. Building definitions

`BuildingDef` gains `workplace?: { role; slots; perWorker; radius? }` and `home?: { residents }`. New entries:

| Type | Size | Cost | Unlock | Role / slots | Notes |
|---|---|---|---|---|---|
| `foresterHut` | 2×2 | 12 log | first cottage | forester / 2 | radius 8; `out` holds 4 slots |
| `courierPost` | 2×2 | 12 plank, 2 stone | first cottage | courier / 3 | |
| `townhouse` | 4×3 | 30 plank, 8 stone | first cottage | home for 2 | `houseTwoStorey` model |
| `townSquare` | 3×3 | n/a | never (not in `BUILD_MENU`) | n/a | `solid: false`; only one per town |
| `sawmill` | | | | sawyer / 1 | |
| `marketStall` | | | | keeper / 1 | `sells` defaults to `['plank']` |
| `cottage` | | | | home for 1 | |

Every cost and size is in `tuning.ts` or `buildings.ts`. `tuning.test.ts` keeps the relationships that matter. For example, a townhouse costs slightly less per resident than a cottage, but more in total and in space, so neither is strictly better.

### 3. Demand, smoothing and desired staff

System **20 (workplaces), every 20 ticks (1 s):**
- Sample each workplace's raw workload W.
- Smooth it: `workload += (W − workload) / demandWindowSecs` (30). That is an exponential average over about 30 s, run once a second.
- `desired = min(staffLimit, max(0, ceil(workload / perWorker − 0.25)))`.

The −0.25 gives a little hysteresis, so a workload just over a boundary doesn't flicker.

| Workplace | Raw workload W | perWorker |
|---|---|---|
| Forester's hut | mature trees within the radius, capped at 12, while `out` has room; plus 1 if `out` holds saplings and there is free grass in the radius | 4 |
| Sawmill | logs queued, plus logs available in workplace outputs and storage, capped at 40 | 20 |
| Market stall | ticked items in stock, plus ticked items available in town, capped at 40 | 20 |
| Courier post | town-wide: doable unclaimed deliveries | 2 |

- **Courier posts:** town-wide desired couriers are shared out to posts in creation order, up to each post's limit.
- **Supply counts in W:** for the sawmill and stall, W includes supply that exists anywhere in town. They hire before couriers are asked to bring anything, which avoids a deadlock where deliveries are only posted once a worker exists.

### 4. Vacancies and hiring

Same system, after demand:
- **Reconcile:** `want = desired − staff.length − open`. Post `want` vacancies when positive. Withdraw the newest open vacancies of that workplace when negative.
- **Hire:** walk the vacancies oldest first. For each one, take the jobless resident with the smallest `joblessSince`, ties broken by id. Hiring sets `workplaceId`, `hiredAt` and `pinned = false`, emits `hired` and counts towards the `employed` stat.
- Distance plays no part, as the spec requires.
- Hiring happens at any hour. A resident hired at night walks to work at dawn.

**Lowering the limit** below current staff releases unpinned workers first, newest `hiredAt` first. Pinned workers are released only if there are still too many.

### 5. Morning rebalancing

When the time of day crosses `dawnAt` (checked on the tick it changes), and `rules.morningRebalance` is on:
- Each workplace whose staff exceeds `desired` releases its surplus unpinned workers, newest first.
- The hiring pass then runs at once, so released workers take the oldest open vacancies.
- Pinned workers are never released by this.

### 6. Duty, routine and the resident task machine

- **Workday:** `dawnAt ≤ timeOfDay < duskAt`.
- **On duty:** workday, plus a `workplaceId`, plus within reach of the workplace.

The task machine keeps `walk`, `act`, `idle` and `nap`, and adds:
- `home`: hidden indoors until dawn (`atHome`)
- `wait`: standing idle at the square or workplace, with an optional reason

`plan()` becomes:
1. **Night:** if carrying, finish the claimed delivery or store the load. Otherwise walk home, then `home`.
2. **Jobless:** walk to a free tile on the Town Square, then `wait`. There is no reason, so no indicator shows.
3. **Napper quirk:** unchanged.
4. Otherwise, the role planner.

The **daily action cap** stays, so that quirks still never lower a day's output. It is re-tuned to the shorter workday: 55% of the day at 1.2 s per action allows about 220 actions, and the cap is set at 160. The quirk parity test is kept.

### 7. Role behaviour

- **Forester:**
  - **Replant:** if `out` holds a sapling and there is free grass in the radius, pick up one sapling at the hut and plant it on the nearest free tile.
  - **Chop:** otherwise, chop the nearest mature tree in the radius (ties by id), gather the logs and saplings that drop, and store them in `out` once carrying 12 or more, or when no trees remain.
  - **Blocked:** idle reasons are "No trees ready nearby" and "Output full: build a crate".
- **Sawyer:** walks to the sawmill and stands. System 50 saws when the sawmill is *worked*: a sawyer on duty in reach, or any player within `interactReach`. The rate is unchanged. Sawyers' `act` animation plays while sawing.
- **Keeper:** stands at the stall. System 55 keeps its cadence, but sells only ticked items, and only while the keeper is on duty. Coins count towards the stall's `today`.
- **Courier:** waits at the post. When free, it runs the claim pass (Decision 9), then walks to the source, `pickup`, walks to the destination, `deliver`, and repeats. On arrival it hands over what fits. Any leftover becomes a store job claimed by the same courier.

### 8. Posting deliveries

System **22, every 20 ticks**, after workplaces. Deliveries are posted in entity insertion order, so they stay deterministic.

- **Inbound** for a destination and item is the sum of `qty` over its unclaimed and claimed deliveries.
- **Shortfall:**
  - blueprint: `remaining − inbound`
  - staffed sawmill: `sawmillWantLogs (20) − logsIn − inbound`
  - staffed stall, per ticked item: `stallStockTarget (20) − stock − inbound`
- **Posting:** a shortfall greater than 0 posts deliveries of up to `courierCarry` (20) each, at the back of the queue. Sawmills and stalls wait until they are short by at least half a carry, so couriers are not sent for one log at a time.
- **Trimming:** when inbound exceeds the need (for example, after the player delivered by hand), unclaimed deliveries to that destination are trimmed, newest first, and deleted at 0. That satisfies "player hand deliveries count" without hooking every hand action.
- **Stale store jobs** are trimmed (newest unclaimed first) when the source now holds less than they ask for.
- **Store jobs:** a workplace output (`out` for the hut, `planksOut` for the sawmill) holding at least `storeAt` (20) more than is already claimed from it posts a store job: `from` is the workplace, `to` is null.

### 9. Claiming, doability and fallback

The **claim pass** runs when a carrier is free. It scans `deliveries` in order and takes the first doable one:

- **Supply job:** the nearest source holding the item, after subtracting what other claims are taking from it. Sources are workplace outputs, crates and sheds, never the stall. The destination must have room.
- **Store job:** the nearest crate or shed with room.
- **Claiming:** sets `claim` with the chosen source and destination. Only one carrier can hold a claim.
- "Nearest" chooses *where* a job's goods come from or go, never *which* job is taken, so the queue stays first-in-first-out.

**Fallback.** For a doable, unclaimed job with `tick − posted ≥ courierFallbackSecs`, whose source is a workplace:
- An on-duty, empty-handed staff member of that source claims it after finishing their current action.
- This also covers supply jobs: the source is chosen first by the same rule. Staff go back to work once it is done.
- Crates and sheds have no staff, so their jobs never fall back.

**Not lost.** A carrier who is reassigned or removed, whose workplace is gone, or who reaches dusk without being able to finish, converts their load into a store job they then carry out. If no storage has room, the load drops as a pile.

**Cancel.** A cancelled delivery is deleted. If it was claimed, the carrier's load goes through the same "not lost" path. The shortfall rule reposts it at the back if it is still needed.

### 10. Commands

| Removed | Added |
|---|---|
| `acceptOffer` | `assignWorker { residentId, workplaceId }` (pins) |
| `declineOffer` | `removeWorker { residentId }` |
| `assignJob` | `setPinned { residentId, pinned }` |
| `unassignJob` | `setStaffLimit { workplaceId, limit }` (closing a vacancy sends `limit − 1`) |
| `setWorkArea` | `setStallItems { stallId, items }` |
| `setCourierRoute` | `cancelDelivery { deliveryId }` |
| `setStall` | `setTownSetting { key, value }` |

`paintFloor` gains `floor: 'road'`. As the game-simulation spec requires, each command validates before mutating anything. Events: `offer` and `jobAssigned` are replaced by `hired { residentId, workplaceId }`, which reuses the `offer` sound.

### 11. Deposits

- **Take what's needed:** blueprints (as today), the sawmill (logs, as today), and the forester's hut (saplings into `out`).
- **Highlighted slot:** crates and sheds, as today, and the stall, which drops its plank, log, stone fallback for the highlighted slot, then the last picked-up item.
- **E at the forester's hut** with no saplings collects its stored logs, like the sawmill's planks.
- **E at the courier post or Town Square** does nothing; the Town Square isn't an interact target.
- **F** opens Manage on the nearest workplace in reach. **Left-clicking a building** in play mode does the same: the building groups already carry `userData.entityId`, so it raycasts against them.

### 12. Town Square and road

**Generation**, in `worldgen.ts` after the clearing and before trees are guaranteed:
1. **Square:** place the 3×3 square with its centre 3 tiles south of spawn. Try the four sides of spawn in a fixed order until all 9 tiles are dry and free.
2. **Road:** for each of the four directions, walk a straight line from the middle of the square's facing edge to the map edge. Reject any line that crosses water, then pick the shortest; ties go in the order N, E, S, W.
3. **Fallback:** if every line crosses water, use an A* path over land to the nearest edge tile, ignoring trees and rocks (removed) but not water.
4. **Lay the road:** remove trees and rocks on its tiles, set `Floor.Road`, and store the edge tile as `town.roadEntry`.

Generation reads only the seeded `rng`, so it stays deterministic.

**Rules:**
- Road tiles cost and refund like paths and use path speed in movement and A*.
- Painting or removing at `roadEntry` is refused with "The road always starts here".
- The square uses the move tool. `placementProblem` already handles it through the solid flag and occupancy. It is excluded from `pickUpBuilding` and the build menu.

**Rendering:**
- Road tiles are flat, crisp paving quads in one instanced mesh, in the palette's road colour.
- The square is one flat paved slab drawn by the building renderer, plus a composite of `coaster/bench` ×2, planters, flowers and `nature/statue_obelisk`.

**Arrival:** `spawnResident` starts at `roadEntry` if the home is reachable from there, else at the square, else at the door (the spec's fallback order).

### 13. Settings

Town settings are listed in `src/sim/townSettings.ts` (key, label, one-line description, default, range, and how to read and write them), next to the `setTownSetting` command that validates against it. Device settings are listed in `src/ui/SettingsPage.tsx`:
- The Settings page, the setup screen's Advanced section and `setTownSetting` validation all read from it, so descriptions and ranges can't drift apart.
- Device settings keep using `settings.ts` (localStorage).
- Town settings are written through `setTownSetting` into `state.settings.rules`, or `notebookHidden`.
- The pause menu loses its inline volume and ambient-occlusion controls and gains a Settings button.

### 14. UI

**Business card.** `hints.ts` returns a `workplace` block for workplace targets: name, staff (name, portrait and status), open vacancies, the `today` figure and a blocked reason. `WorldHints` renders it inside the existing card.

**Portraits.** A small `usePortrait(model)` renders each Mini Characters model once to a 96 px image on a shared offscreen renderer and caches it by model. It is reused later by 1b and co-op.

**Manage panel** (`Panels.tsx`, new `WorkplacePanel`):
- staff rows with Remove and a pin toggle
- open vacancies
- "Assign…", listing jobless residents by name
- staff limit − and +
- today and yesterday
- stall item ticks
- for the forester's hut, a radius ring

**Jobs board** (new `JobsBoard.tsx`), a side panel like the Notebook:
- **Vacancies:** per workplace, staff names and open slots with "Close".
- **Deliveries:** item × qty, from → to, and waiting, claimed by name, or blocked with its reason, with "Cancel".
- J toggles it, and a HUD button opens it.

**Removed:** `WorkerTools.tsx`, the `area` and `route` tool modes, `areaDraft`, and the resident panel's job buttons. The resident panel now shows name, quirk, workplace, pin state and status, with "Stop working".

**Residents:**
- hidden while `atHome`
- `wait` at the square plays idle
- the idle indicator shows only when a task has a reason

### 15. Save upgrade (`src/sim/migrate.ts`)

`MIGRATIONS[1]` calls `migrateV1(state)`, a pure function on the parsed v1 state, run before validation's shape check. It:
- drops each resident's `job`, `offer` and `demos`, puts any `carrying` down as a pile at their position, and adds the new fields with `joblessSince = tick`
- maps cottages' `residentId` to `homeOf`, and adds the new building fields everywhere, with `sells: ['plank']` on stalls
- removes `unlockedJobs`, and adds `vacancies: []`, `deliveries: []`, `nextJobId` and `settings.rules` with defaults
- places the Town Square on the nearest free 3×3 of owned, dry land, searching in rings from `map.spawnX` and `spawnZ`
- builds the road with A* over tiles that are walkable, unoccupied and have no floor, from the square's edge to the nearest map edge, leaving any existing tile alone. With no path, `roadEntry = null`.
- sets `formatVersion: 2`

Notebook stats and claims carry over. The retired `teachJob` keys are left in place and are harmless.

**Safety copy.** Before an upgraded town is first autosaved, `saves.ts` writes the original text to `cozy-town:town:<id>:v1` once, so a bad upgrade can be undone by hand.

### 16. Notebook goals and unlocks

`GOALS` becomes, in this order:
1. chop 5 logs
2. build a sawmill
3. build a market stall
4. sell 10 planks
5. build a cottage
6. get a resident working (`employed ≥ 1`)
7. build a forester's hut
8. build a courier post
9. craft a decoration
10. fulfil a request
11. have 3 residents working
12. build a townhouse
13. buy more land

The forester's hut, courier post and townhouse unlock with `firstCottage`. Sandbox mode unlocks all of them except the Town Square.

### 17. Applying commands while paused
While the game is paused (for example on the Settings page), the session applies sent commands at once through `sim.flush()`. Commands still go through the same handlers and validation; time does not advance.

### 18. System order

| Order | System |
|---|---|
| 20 | workplaces (demand, vacancies, hiring; once per second) |
| 22 | deliveries (posting and trimming; once per second) |
| 40 | construction |
| 50, 51 | sawmill and carpentry |
| 55 | stall sales |
| 60 | request board |
| 65 | residents (routine, claim pass, tasks) |
| 70 | arrivals |
| 90 | unlocks |
| 95 | notebook |

The per-second systems use `s.tick % 20 === 0`, and dawn detection compares this tick's time of day with the previous tick's.

## Risks / Trade-offs

- **The sawmill now needs someone present.** Early towns saw only while the player stands there, which is slower than today's walk away and come back. → `sawmillTicksPerLog` stays at 3 s, so 10 logs take 30 s of standing. The card says "Stay here to saw, or hire a sawyer". Revisit if playtesting says it drags.
- **A large rewrite of the worker code.** → Keep `stepWalk`, `inReach`, `walkTo` and the pathfinding as they are. Rewrite `plan` and the role planners behind tests for each scenario first.
- **Queue behaviour is subtle:** reservation, trimming and fallback. → Unit-test each spec scenario against a blank town (like the existing `blankSim`). Add a soak test that runs a 3-day town and checks that items are conserved: everything chopped equals what is stored, carried, piled, sawn or sold.
- **Bugs in the save upgrade could damage towns.** → The safety copy (Decision 15). Run the upgrade against fixture saves made from the current `main` branch, including a mid-delivery courier and a busy town.
- **Performance:** claim and doability scans grow with deliveries × sources. → Claims run only for free carriers, and posting runs once a second. Slice-scale towns have under 50 deliveries and 20 sources. Profile the soak test.
- **New towns from the same seed differ from version 1**, because of the square and road. → Accepted. The determinism spec is about repeating within one version.
- **Hidden-at-home residents could confuse players looking for someone at night.** → The jobs board and resident names still list them as "At home".

## Migration Plan

1. Ship save format 2 with `MIGRATIONS[1]`. Opening or importing a v1 save upgrades it in memory, keeps a safety copy, and autosaves as v2.
2. Rollback: an older build refuses v2 saves with the existing "newer version" message. The v1 safety copy can be exported by hand from IndexedDB if needed.

## Open Questions

- Exact costs, radii, targets and per-worker numbers are first guesses, to be tuned by playtesting within the relationships in `tuning.test.ts`.
