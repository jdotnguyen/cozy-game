# Design: New-game start and progression

## Context

See proposal.md for the why. The current state that shapes the approach:

- **New towns.** `newGame()` generates the world and places the Town Square beside spawn (`placeGeneratedSquare`), before forests. It then lays the road and claims a 2×2 block of 16-tile areas around spawn. The spawn clearing has radius 7.
- **Build-menu unlocks.** Unlocks are milestone strings (`start`, `firstSawmill`, `firstSale`, `firstCottage`, `carpentry`, `never`). A system checks them against `notebook.stats` and pushes types into `s.unlockedBuildings`. "Everything unlocked" puts every type in that list at creation.
- **Charm.** Charm is a plain number (`s.charm`), changed when decorations or flowerbeds are placed or removed and shown in the top bar. Nothing reads it. "Reputation" was only ever planned and doesn't exist in code.
- **Notebook.** Goals are a code list (`GOALS`) with progress functions over `notebook.stats` counters (`built:<type>`, `sold:<item>`, `picked:<item>`, `hires`, `crafted`, `requestsFulfilled`). Claims are keyed by goal id in the save.
- **Decorations.** Today these are three crafted items (bench, birdhouse, fence), placed from the backpack as 1×1 buildings.
- **Device preferences.** These live in localStorage (`src/game/settings.ts`), and the Settings page's This device tab lists them in `DEVICE_SETTINGS`. Town settings use the `TOWN_SETTINGS` registry and the `setTownSetting` command.
- **Keys in use:** WASD and the arrows, E, F, B, R, N, J, X, 1–8 and Esc. T, H and C are free.
- **Save format** is 2. `MIGRATIONS[1]` upgrades version 1 and keeps a safety copy.

## Goals / Non-Goals

**Goals:**
- Everything that changes the town stays in the deterministic sim: bars, tiers, gifts, abilities, starter town and decorations. UI-only concerns stay out of the save: tips, tracking, cards, cheering.
- One data table each for bar sources, tier rewards, decoration sets and starter layouts, so later changes fill rows rather than code paths.
- Tier rewards are derived from "highest tier reached", so a later change that ships a reward applies to old towns without a migration.

**Non-Goals:**
- No new production chains, visitors or gateways (change 2). Tourism's sources in 1b are the road, the square's surroundings, decorations and goals.
- No co-op (change 3). Tips and tracking are written per local player, and the edge arrow takes a list of targets so co-op can reuse it, but nothing is synced.
- No tier-4+ abilities and no tier-7/9 decoration sets. They are placeholders (see the tier table).
- No player sleep, energy or food, ever.

## Decisions

### 1. Bars: computed "current" value, stored "best" value
Each second, system 92 computes each bar's *current* value as the sum of three parts:
- **Structures now present:** buildings, decorations, floor tiles, housed and working residents.
- **Cumulative activity:** read from `notebook.stats` counters that only grow, such as coins from sales, planks sawn, trees planted, crafts, requests and land bought.
- **Goal boosts:** stored in `progress.bonus[bar]`.

The saved *best* is `max(best, current)`. Tiers come from *best* only.

This makes "never drops" and "no farming" fall out for free: removing and re-placing a bench lowers and restores *current*, but *best* never moves. Recomputing beats event-driven increments, which drifted with the old charm (move, cancel and refund edge cases).

*Alternatives considered:* incrementing on events (simpler per event, but every remove/move/refund path would need care); per-entity "already counted" flags (would bloat the save).

New activity counters (stats) are added where missing:
- `sawn:plank` in production
- `planted:tree` (foresters and the planting brush)
- `earned:sales` (coins from stall and keeper sales)
- `painted:path` and `painted:flowerbed` (for goals): net counts. Removing a refunded tile takes it back off, so a paint goal can't be met by painting and removing the same tiles.

Upgraded version 2 towns seed `sawn:plank`, `planted:tree` and `earned:sales` from the older counters (`planksMade`, sapling counts, `sold:*` at today's prices). They seed the painted counts from the tiles on the map, so the town keeps credit for what it already did.

Starting values (tuned in task 3.6 by the first-session test):

| Source | Comfort | Commerce | Nature | Industry | Culture | Tourism |
|---|---|---|---|---|---|---|
| Cottage / townhouse | 6 / 14 | | | | | |
| Resident housed / working | 2 / – | | | – / 2 | | |
| Lamp | 1 | | | | | 1 |
| Bench / birdhouse / fence (crafted) | 2 / – / 1 | | – / 5 / – | | 1 / 1 / – | |
| Sawmill / forester's hut | | | – / 4 | 8 / 4 | | |
| Market stall / courier post | | 8 / 3 | | – / 4 | | |
| Crate / storage shed | | | | 1 / 4 | | |
| Carpentry bench / request board | | – / 1 | | 2 / – | 6 / 4 | |
| Town Square | | | | | | 5 |
| Path / flowerbed / road tile | 0.2 / 1 / – | | – / 3 / – | | | – / – / 0.5 (first 20) |
| Decoration piece within 3 tiles of the square | | | | | | +1 |
| Every 5 coins from sales | | 1 | | | | |
| Every 10 planks sawn | | | | 1 | | |
| Tree planted | | | 0.5 | | | |
| Decoration crafted / request fulfilled | | | | | 4 / 6 | |
| Land area bought | | 10 | | | | |
| Decoration set piece | its set's value (3–8) | | | | | |

Values are summed as numbers and shown rounded down.

### 2. Tier thresholds and the first-session test
All bars share thresholds: 30, 80, 160, 280, 450, 700, 1000, 1400, 1900 and 2500. Past tier 10, every further 600 points is an "overflow tier" that counts toward stars.

The starter town alone must stay under 30 in every bar. With the values above (lowered from the first draft in task 3.1, which put Comfort at about 44 once benches and paths were counted) it stands at 25.8–27.6 Comfort (by layout), 12 Commerce, 4 Nature, 17 Industry, 6 Culture and 17 Tourism, plus 4 Industry once both residents work.

A headless test plays a scripted first session from a starter town (task 3.6): follow the first goals, sell, build a cottage and a carpentry bench, craft, paint a path and flowerbeds, and decorate the square. It asserts tier 1 in every bar within 40 in-game minutes and no tier 3 in any bar. The thresholds and source values above are tuned until it passes.

Final numbers (task 3.6, `src/sim/balance.test.ts`, three seeds): the table above as it now stands, with sales at 1 Commerce per 5 coins (was 10), planted trees at 0.5 Nature (was 1, since foresters plant about 100 trees in 40 minutes) and flowerbeds at 3 Nature (was 2). The thresholds are unchanged. After 40 minutes the bars stand at 68–70 Comfort, 36–85 Commerce, 34–91 Nature, 49–117 Industry, 71 Culture and 35 Tourism, reaching level 3. The tightest margins over tier 1 are Nature (34), Tourism (35) and Commerce (36).

### 3. Tier rewards registry, derived unlocks
`TIERS[bar][tier]` gives each tier its reward and gift:
- **reward:** `{ kind: 'decor', set }`, `{ kind: 'ability', id }` or `{ kind: 'later', name, change }`
- **gift:** a coin amount. Placeholders give `20 × tier` coins; shipped rewards give none.

`progress.rewarded[bar]` is the highest tier whose gift and card have been given, so each tier is rewarded once. Unlock checks don't read it:
- `hasAbility(s, id)` is true when the town is in sandbox, or when the tier that grants `id` is no higher than `tierOf(best)`.
- Decoration sets use the same check.

A later change that turns a `later` row into `ability` therefore unlocks for every town that already passed it. Commands gate on `hasAbility`, so the checks stay in the sim.

### 4. Decorations as one building type
A single `BuildingType` `'decor'` gets a `decor: DecorId` field on the entity. A data table `DECOR` gives each piece its fields:
- name, model, set, footprint (mostly 1×1, a few 2×1)
- `walkable`, coin price, and bar values

The `placeDecoration` command checks:
- the set is unlocked
- the player can afford it
- the existing `placementProblem` rules pass

It then charges coins and creates the building already finished. The Remove tool refunds the price; Move works unchanged.

*Alternatives considered:*
- One `BuildingType` per piece: about 60 union members and BUILDINGS entries, and every exhaustive switch would grow.
- Crafted items like the bench: too many items for an 8-slot backpack, and crafting isn't the intended source.

Walkable pieces (flowers, grass) do write `map.occupant`, like the Town Square, but `blocksWalking` reads their `walkable` flag, so pathing and movement pass over them while placement and Remove still find them. (The first draft kept them off the grid with a separate `decorAt` index; the occupant approach needs no extra index or save field and behaves the same.)

### 5. Starter town layouts
`STARTER_LAYOUTS` holds 3 hand-made layouts, each about 14×12 tiles. Each lists pieces relative to the square's side facing away from the road:
- `{type, dx, dz, rot}` for buildings
- path tiles
- lamps and benches, as placed `lamp` and `bench` buildings

Placement runs in `newGame` after `claimStartingLand`:
1. The seed picks the starting layout and rotation order.
2. Each of the 4 square sides not used by the road is tried, with offsets up to 6 tiles.
3. The first fit wins. Every tile must be owned, dry, off the road and off the square, and must keep the spawn tile and its 4 neighbours free.
4. Trees and rocks under the footprint are removed, using the same helper the road uses.
5. Buildings are created finished. The sawmill starts with 20 logs and the stall with 10 planks, so work piles up and the residents are hired within the first minute even when no trees stand near the forester's hut.
6. Residents are spawned at their cottage doors via `spawnResident(..., { at: 'home' })`, with no road walk.
7. `unlockedBuildings` gains every type the starter town contains plus the `firstSawmill`, `firstSale` and `firstCottage` unlocks (the starter sawmill doesn't count as built, so without this the carpentry bench would stay locked).
8. `settings.starterTown` records the toggle. Starter goals are skipped (Decision 6).

No fit means no starter town and a `notice` event on the first tick.

*Alternatives considered:* procedural layouts (harder to make look good, and the user asked for hand-made ones); placing the town during world generation before forests (it needs owned land, which is claimed after generation).

### 6. Notebook goals v2
`Goal` gains three fields:
- `bar`
- `boost` (bar points on claim: 10 for small goals, 15 for medium)
- `starterBuilt?: true`

Coin rewards drop from 10/20 to 8/16 (small/medium), so the 17 goals total 192 coins and stay under the `landBasePrice × 5` bound (200) that the Notebook's "rewards are bonuses" test checks.

At creation with the starter town, `starterBuilt` goals are marked `completed` and `claimed` with no reward, so they never show and `allDone` still works. Goal ids are kept for save compatibility. New goals are appended to the list:

| # | id | Text | Bar | Notes |
|---|---|---|---|---|
| 1 | chopLogs | Chop 5 logs | Industry | first goal in both starts |
| 2 | buildSawmill | Build a sawmill | Industry | starterBuilt |
| 3 | buildStall | Build a market stall | Commerce | starterBuilt |
| 4 | sellPlanks | Sell 10 planks | Commerce | |
| 5 | firstWorker | Get a resident working | Industry | starterBuilt |
| 6 | buildForester | Build a forester's hut | Nature | starterBuilt |
| 7 | buildCourierPost | Build a courier post | Industry | starterBuilt |
| 8 | buildCottage | Build a cottage | Comfort | |
| 9 | paintPath | Paint 10 path tiles | Comfort | new |
| 10 | buildCarpentry | Build a carpentry bench | Culture | new |
| 11 | craft | Craft a decoration | Culture | |
| 12 | request | Fulfil a request | Culture | |
| 13 | flowerbeds | Plant 5 flowerbeds | Nature | new |
| 14 | decorateSquare | Place 3 decorations by the Town Square | Tourism | new; within 3 tiles of it |
| 15 | threeWorking | Have 4 residents working | Industry | target raised from 3 |
| 16 | buildTownhouse | Build a townhouse | Comfort | |
| 17 | buyLand | Buy more land | Commerce | |

The list order matters because the Notebook shows the first 4 unclaimed goals. For that reason the v2 list is reordered in code, and the goal ids stay the same.

### 7. Tips live on the device
A `src/game/tips.ts` catalogue lists each tip's id, topic, text (12 words or fewer) and `more` (1–2 lines). Each tip has one trigger:
- a sim event type (`hired`, `goalCompleted`, `tierReached`, `levelUp`, …)
- a UI action (build mode opened, Manage opened, jobs board opened, goal tracked)
- or a cheap state predicate checked once a second (facing a tree, a delivery waiting more than 30 s, enough coins for land)

A `tipsStore` in localStorage key `cozy-town:tips` holds `{ seen: string[], show: boolean, welcomed: string[] }`. `welcomed` lists town ids. A queue shows one card at a time. With `show` off, triggered tips are recorded as seen but not shown.

The welcome card is keyed by town id and names the first unclaimed goal. It offers Track and Got it.

### 8. Tracking in the session UI
`session.ui.tracked: string | null`. A pure function `goalTarget(s, goalId, player)` in `src/game/tracking.ts` returns one of:
- `{ kind: 'entity', id }`
- `{ kind: 'build', building }`
- `{ kind: 'tool', tool: 'path' | 'flowerbed' }`
- `null`

Each goal maps to a resolver:

| Goal | Resolver |
|---|---|
| chop | the nearest tree with hp |
| sell | the nearest stall |
| request | the request board |
| build / paint goals | `build` or `tool`, until a blueprint of that type exists; then the blueprint |
| decorateSquare | the square |
| threeWorking | the jobs-board button: no world target, and the J button pulses |

Rendering is split three ways:
- **`TrackTint`:** a few transparent quads over the target's footprint, in its own small mesh.
- **`EdgeArrows`:** an HTML overlay that projects targets with the camera and clamps them to a screen-edge inset. It takes a list so co-op can add player arrows.
- **Build button and menu:** read `goalTarget` to pulse and mark.

Completion is caught from the `goalCompleted` event for the tracked id: play the chime and clear `tracked`.

### 9. Tier-2 abilities
| Ability | Bar tier | Where | Gate |
|---|---|---|---|
| Faster paths | Comfort 2 | `tileSpeed` multiplies path and road speed by `pathSpeedMultiplierUpgraded` (2.0 instead of 1.6) | sim, `hasAbility` |
| Manage from anywhere | Commerce 2 | jobs board rows open `openManage(session, id, { anywhere: true })`, skipping `PANEL_REACH` | UI. Workplace commands already have no reach check |
| Planting brush | Nature 2 | new paint kind `'sapling'` and command `plantSaplings { tiles }`. It plants on free, owned, floorless grass or meadow, using the nursery tree stage, and spends saplings from the backpack | sim |
| Auto-pickup | Industry 2 | the movement system picks up piles within 0.5 tiles when there's room (same code as E) | sim |
| Copy building | Culture 2 | the C key on a hovered or faced building enters build mode with its type and rotation. Decorations copy their piece | UI. Placement is the normal command |
| Quick travel | Tourism 2 | H key or a Town panel button sends `travelToSquare`, which moves the player to the nearest free tile of the square | sim |

### 10. Town level and stars
`totalTiers` is the sum over bars of `tierOf(best)`, plus overflow tiers. The level is the highest `L` whose threshold is met. Level thresholds on `totalTiers`:

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tiers needed | 0 | 3 | 6 | 10 | 15 | 21 | 28 | 36 | 45 | 54 |

Stars are `max(0, totalTiers − 54)`, so they keep coming from overflow tiers. `progress.level` and `progress.stars` are stored to detect changes.

On a rise, the sim emits `levelUp { level }` and `star { n }`, and gives the gift: `30 × level` coins for a level, 150 per star. Levels gate nothing.

### 11. Celebrations are presentation
The sim emits `tierReached { bar, tier, reward }`, `levelUp` and `star`. The UI shows:
- a reward card: a small corner card for a tier, a centred card for a level that fades on its own
- a jingle: the existing Kenney `music-jingles`
- cheering: `Residents.tsx` plays a 3-second hop on every visible resident, as render-only state

Events emitted during migration or creation are suppressed, so upgraded towns don't celebrate.

### 12. Charm removal
The following are removed:
- `s.charm`, `charm` on BUILDINGS and ITEMS, and `TUNING.flowerbedCharm`
- the charm code paths in `building.ts`
- the top-bar charm stat

Decoration values move into the bar source table.

### 13. Save format 3
`MIGRATIONS[2] = migrateV2`. It:
- deletes `charm`
- adds `settings.starterTown = false`
- adds `progress` with `best` set to the computed current values, `bonus` all zero, `rewarded` set to the reached tiers, and `level` and `stars` to match

It emits nothing. A safety copy is kept at `…:v2`. Version 1 saves chain v1 → v2 → v3.

### 14. System order
| Order | System |
|---|---|
| 20–70 | existing |
| 90 | unlocks: milestone plus tier-derived. The build menu reads `hasAbility` and decoration sets directly; `unlockedBuildings` keeps the milestone list |
| 92 | bars: once a second, recompute current, update best, reward tiers, update level and stars |
| 95 | notebook |

Goal boosts are added on claim, inside the `claimGoal` command.

## The tier table (for review)

**Kinds:**
- **Decor:** a decoration set.
- **Ability:** a real unlock.
- **Later:** a placeholder that gives a coin gift until the named change ships it.

**Ships:** "1b" means it works in this change.

### Comfort 🏡
| Tier | Reward | Kind | Ships |
|---|---|---|---|
| 1 | Garden seating: cushioned bench, rounded chair, round table, potted plant | Decor | 1b |
| 2 | Faster paths: paths and the road speed walking up further | Ability | 1b |
| 3 | Lamplight: round and square floor lamps, campfire stand, planter | Decor | 1b |
| 4 | Family house: a home for 3 | Later | change 2 |
| 5 | Picnic: tablecloth table, small tent, stone campfire, log seat | Decor | 1b |
| 6 | Evening hours: workplaces near lamps stay open 2 hours after dusk | Later | change 2 |
| 7 | Cottage gardens: hedges, garden fences, gate | Later | later |
| 8 | Bigger backpack: 12 slots | Later | later |
| 9 | Fountain plaza: ring statue, columns, planters | Later | later |
| 10 | Headline: Grand manor (home for 6). Landmark: clock tower | Later | later |

### Commerce 🪙
| Tier | Reward | Kind | Ships |
|---|---|---|---|
| 1 | Market dressing: two parasols, barrel, large box | Decor | 1b |
| 2 | Manage from anywhere: open any Manage panel from the jobs board | Ability | 1b |
| 3 | Signs & bins: signpost, two bins, chest | Decor | 1b |
| 4 | Auto-sell surplus: storage above a set level is offered to stalls | Later | change 2 |
| 5 | Café terrace: cross table, modern chairs, coffee table, small plant | Decor | 1b |
| 6 | Courier carts: couriers carry 30 | Later | later |
| 7 | Market hall dressing | Later | later |
| 8 | Courier vans: couriers ride and carry 40 | Later | later |
| 9 | Fairground bunting | Later | later |
| 10 | Headline: trade deals (sell surplus at the road entry). Landmark: grand market hall | Later | later |

### Nature 🌿
| Tier | Reward | Kind | Ships |
|---|---|---|---|
| 1 | Wildflowers: purple, red and yellow flowers, bush, red mushrooms | Decor | 1b |
| 2 | Planting brush: paint saplings onto grass in build mode | Ability | 1b |
| 3 | Rock garden: flat rock, top rock, detailed stump, leafy grass | Decor | 1b |
| 4 | Faster regrowth: stumps on owned land regrow twice as fast | Later | change 2 |
| 5 | Woodland: log stack, old stump, tall mushrooms, large bush | Decor | 1b |
| 6 | Orchards: fruit trees as a farm crop | Later | change 2 |
| 7 | Bridges: wooden and stone bridges over water | Later | later |
| 8 | Windmill | Later | later |
| 9 | Topiary: triangle bushes, large pots | Later | later |
| 10 | Headline: nature reserve (wild animals visit). Landmark: ancient tree | Later | later |

### Industry ⚙️
| Tier | Reward | Kind | Ships |
|---|---|---|---|
| 1 | Workyard: open barrel, open box, large log stack, bucket | Decor | 1b |
| 2 | Auto-pickup: walking over piles picks them up | Ability | 1b |
| 3 | Toolshed: workbench, anvil bench, axe, plank pile | Decor | 1b |
| 4 | Warehouse: large storage, 48 slots | Later | change 2 |
| 5 | Yard machinery: tank, solar panel, small chimney, barrel | Decor | 1b |
| 6 | Second shift: the sawmill keeps sawing until midnight | Later | later |
| 7 | Containers: shipping containers | Later | later |
| 8 | Freight depot | Later | later |
| 9 | Water tower and windmill set | Later | later |
| 10 | Headline: export by freight train. Landmark: freight station | Later | later |

### Culture 🎨
| Tier | Reward | Kind | Ships |
|---|---|---|---|
| 1 | Statues: head, column, block | Decor | 1b |
| 2 | Copy building: C copies the building in front of you | Ability | 1b |
| 3 | Garden art: ring statue, broken column, large and small pots | Decor | 1b |
| 4 | Festivals: an occasional festival day in the square | Later | later |
| 5 | Reading nook: open bookcase, lounge chairs, radio | Decor | 1b |
| 6 | Craft workshop: more crafted decorations | Later | change 2 |
| 7 | Amphitheatre set | Later | later |
| 8 | Carousel ride | Later | later |
| 9 | Fairground set | Later | later |
| 10 | Headline: theme-park ride. Landmark: grand coaster | Later | later |

### Tourism 🧳
| Tier | Reward | Kind | Ships |
|---|---|---|---|
| 1 | Welcome: signpost, park bench, flower bed, grass tuft | Decor | 1b |
| 2 | Quick travel: H takes you to the Town Square | Ability | 1b |
| 3 | Park: park tree, bin, steps, information stand | Decor | 1b |
| 4 | Shuttle stop: a second gateway | Later | change 2 |
| 5 | Campsite: large tent, small tent, log campfire, plank campfire | Decor | 1b |
| 6 | Train station | Later | change 2 |
| 7 | Harbour set: boats as decoration | Later | later |
| 8 | Overview map | Later | later |
| 9 | Ferry | Later | later |
| 10 | Headline: airport. Landmark: control tower (once art exists) | Later | later |

The model ids for the shipped sets have been checked against the catalog:
- Comfort 1: `furniture/benchCushion`, `chairRounded`, `tableRound`, `pottedPlant`.
- Commerce 1: `commercial/detail-parasol-a`, `detail-parasol-b`, `survival/barrel`, `box-large`.
- Nature 1: `nature/flower_purpleA`, `flower_redA`, `flower_yellowA`, `plant_bush`, `mushroom_redGroup`.
- Industry 1: `survival/barrel-open`, `box-open`, `nature/log_stackLarge`, `survival/bucket`.
- Culture 1: `nature/statue_head`, `statue_column`, `statue_block`.
- Tourism 1: `survival/signpost`, `coaster/bench`, `coaster/flowers`, `coaster/grass`.
- Tiers 3 and 5 likewise. Final picks and scales are settled in the lineup scene (task 7.1): scales live in `MODEL_OVERRIDES`; the flat rock uses `survival/rock-flat-grass` (the nature flat rock renders as an outline), the park's information stand is `nature/sign` (the coaster stall is a 2×2 kiosk), and the wildflowers use the unused `flower_*C` models so the meadow and flowerbed flowers keep their size. The full table is `DECOR` in `src/sim/decor.ts`.

## Risks / Trade-offs

- **[Balance]** Thresholds that feel wrong. → The first-session test pins tier 1. A second test pins "no bar past tier 3 in session one". The values live in one table.
- **[Tourism starved before visitors]** Tourism could stall in 1b. → Square decorations count, and the `decorateSquare` goal and road tiles give enough for tier 2. Change 2 adds visitors as the main source.
- **[Decoration scale]** About 54 pieces from packs at different scales. → Each set is reviewed in the lineup scene. `MODEL_OVERRIDES` handles outliers, and anything that can't be made to look right is swapped for another catalog model.
- **[Starter town doesn't fit]** Odd seeds may leave too little land. → 3 layouts × 4 rotations × 4 sides × offsets, a 150-seed test, and a graceful no-starter fallback with a notice.
- **[Tips annoy]** Too many tips would nag. → One card at a time, 12 words or fewer, once per device, Show tips off silences them, and only about 14 tips in 1b.
- **[Recompute cost]** Recomputing the bars once a second iterates every entity and the floor array. → About 10k tiles on a large map is cheap at 1 Hz. Floor counts are cached by `navVersion`.
- **[Placeholder churn]** When a later change ships a reward, its gift was already paid. → Accepted. The gift is a thank-you, and the unlock still arrives.

## Migration Plan

1. Save format 3 with `migrateV2` and a safety copy (Decision 13). Version 1 fixtures chain through. A new version 2 fixture is captured from the current game before charm is removed (task 1.1).
2. No rollback is needed beyond the safety copy: older builds can't read format 3, as with format 2.
