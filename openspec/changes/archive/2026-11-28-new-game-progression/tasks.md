# Tasks

Tasks marked **[UI]** are scoped slices for the Sonnet `implementer` agent. The rest are done in the main session.

## 1. Fixtures, state model and charm removal

- [x] 1.1 Capture version 2 fixture saves from the current code into `src/sim/fixtures/`, before any state change:
  - `fresh.v2.json`: a new town
  - `decorated.v2.json`: a town with benches, a birdhouse, flowerbeds, paths, a cottage with a working resident, sales and a claimed goal, built through commands

  Verify each passes today's `validateSave`.
- [x] 1.2 Add `progress` (`best`, `bonus`, `rewarded`, `level`, `stars`), `settings.starterTown`, the `'decor'` building type with its `decor` field, `formatVersion: 3`, and the new events (`tierReached`, `levelUp`, `star`). Remove `charm` from state, BUILDINGS, ITEMS, tuning, the charm paths in `building.ts` and the top bar (design decisions 12 and 13). Verify `npm run typecheck` and `npm test` pass, with charm tests rewritten or removed.
- [x] 1.3 Add the activity counters `sawn:plank`, `planted:tree`, `earned:sales`, `painted:path` and `painted:flowerbed` where the actions happen. Verify with unit tests that each counter rises from its action and never falls.

## 2. Bars, tiers and level (sim)

- [x] 2.1 Implement `src/sim/features/progression.ts` (design decisions 1–3): the bar source table, `currentBars(s)` with floor counts cached by `navVersion`, system 92 updating `best`, `tierOf`, the `TIERS` registry for all 60 rows, `hasAbility` and decoration-set unlocks (sandbox: all). Verify with unit tests for the town-progression scenarios "Building a cottage", "Each bar has its sources", "Sales raise Commerce", "Pick up a bench" and "No farming".
- [x] 2.2 Reward tiers once: emit `tierReached`, pay placeholder gifts, advance `rewarded`. Verify with tests for "Tier reached" and "Placeholder rewards", and that a later-shipped reward applies to a town past that tier without a new `tierReached` event (simulate by flipping a row in a test copy of the registry).
- [x] 2.3 Town level and stars (decision 10): thresholds, `levelUp` and `star` events, and gifts. Verify with tests for "Level up" and "First star", and that the level never drops.
- [x] 2.4 Notebook goals v2 (decision 6): `bar`, `boost`, `starterBuilt`, the reordered list with the new goals and their stats, and boosts added on claim. Verify with updated `notebook.test.ts`: "Claim reward" adds the boost, "Starter town skips built goals", the existing goal-progress and economy-goal scenarios, and the reward bound (each goal ≤ medium, total < landBasePrice × 5).

## 3. Starter town and abilities (sim)

- [x] 3.1 Write `STARTER_LAYOUTS` (3 layouts) and `placeStarterTown` (decision 5): fitting by side, rotation and offset; clearing nature; finished buildings, paths, lamps and benches; residents at home; unlocks; skipped goals; the no-fit notice. Call it from `newGame` when `settings.starterTown`. Verify with `starterTown.test.ts`:
  - "Day one" contents
  - "Same seed, same town"
  - "Fits every seed": 50 seeds per size, all tiles owned and dry, spawn, square and road clear
  - "No room": a water-forced island
  - "Cottage already unlocked"
  - "Tiers are earned"
- [x] 3.2 Verify "Hired on their own": a starter town with no input has both residents working within 60 s.
- [x] 3.3 Decorations in the sim (decision 4): the `DECOR` table for the 18 shipped sets (tiers 1, 3, 5), `placeDecoration` (unlock, coins, placement rules), walkable pieces kept off the nav grid with a `decorAt` index, Remove refunds, Move works. Verify with tests for "Place a piece", "Can't afford", "Walk through flowers", "Refund", "Statue for Culture" and "Set unlocked".
- [x] 3.4 Abilities in the sim (decision 9): faster paths in `tileSpeed`, `plantSaplings` with the `'sapling'` paint kind, auto-pickup in movement, `travelToSquare`, each gated by `hasAbility`. Verify with tests for "Faster on paths", "Plant a row" (skipped tiles keep saplings), "Walk over logs", "Home in one step", and that each command is rejected below its tier.
- [x] 3.5 Everything unlocked: every decoration set and ability available from creation; bars still rise. Verify with the land-ownership "Sandbox abilities" scenario test.
- [x] 3.6 The first-session balance test (decision 2): a scripted starter-town session following the goals for 40 in-game minutes reaches tier 1 in every bar and tier 3 in none. Tune the source values and thresholds until it passes, and record the final numbers in design.md.

## 4. Save format 3

- [x] 4.1 Implement `migrateV2` and `MIGRATIONS[2]` with a `:v2` safety copy (decision 13). Verify with `migrate.test.ts`:
  - both v2 fixtures upgrade with items and coins conserved, bars above zero from what exists, tiers reached marked rewarded with no gifts, and a matching level
  - "Version 1 towns" chain v1 → v2 → v3 for the v1 fixtures
  - a round trip of a v3 town is equal
  - the upgraded town ticks for a day

## 5. Tips and tracking (game layer)

- [x] 5.1 [UI] `src/game/tips.ts` (decision 7): the catalogue of about 14 tips with topics, text of 12 words or fewer and `more`; the device store at `cozy-town:tips`; triggers from sim events, UI actions and once-a-second predicates; a one-at-a-time queue; Show tips off records without showing. Verify with unit tests for "Never twice", "Tips off", the queue order, and a check that every tip's text is 12 words or fewer.
- [x] 5.2 [UI] `src/game/tracking.ts` (decision 8): `goalTarget` resolvers for every goal; `session.ui.tracked`; clearing on `goalCompleted` with the chime. Verify with unit tests for "Switch goals", "Nearest tree" (retargets after felling), "Cottage blueprint" and "Chime" (event clears tracking), and that tracking is not in the saved state.

## 6. Interface

- [x] 6.1 [UI] HUD: a level badge in place of charm, with rank, level and progress; a Town panel (T or click) with six bars, next rewards, level, stars and "Go to the square" when unlocked; a Build button that pulses for tracked build goals. Verify in the browser with no console errors, and that T toggles the panel without pausing.
- [x] 6.2 [UI] Notebook: Goals and Guide tabs; each goal shows its bar icon; click to track, with the tracked goal marked; the Guide lists seen tips by topic. Verify in the browser: "Switch to the Guide", "Track from the list", "Read again".
- [x] 6.3 [UI] Tip card and welcome card (with Track), plus Show tips and Reset tips rows on the This device tab, where Reset reports a count. Verify in the browser: a new town shows the welcome card once, the build-mode tip shows once, and Reset tips makes it show again.
- [x] 6.4 [UI] Tracking visuals: `TrackTint` over the target footprint, `EdgeArrows` taking a list of targets, and the build-menu mark. Verify in the browser that "Off-screen target" shows and hides its arrow as the camera moves, and that the tint doesn't block clicks.
- [x] 6.5 [UI] Build menu: a Decorations section grouped by set with prices; locked entries say what unlocks them; the planting brush tool (Nature 2); C to copy a building (Culture 2); jobs-board rows open Manage from anywhere (Commerce 2); H for quick travel. Verify in the browser with the sandbox setting, plus the "Locked decoration set" scenario in a normal town.
- [x] 6.6 [UI] Celebrations: the tier card, level-up card with jingle, star card, and a 3-second resident hop on `levelUp`. Events during creation and migration are suppressed. Verify in the browser using a dev hook to raise a bar, with no console errors.
- [x] 6.7 [UI] Setup screen: a "Start with a small town" toggle (default on), with the map preview showing the starter town. Verify in the browser that turning it off gives a town with only the square and road.

## 7. Art

- [x] 7.1 Add the 18 shipped decoration sets and their models to the manifest, plus each starter layout, to the lineup scene. Tune scales with `MODEL_OVERRIDES` where needed, and swap any piece that can't look right for another catalog model, updating design.md. Verify at `/?scene=lineup`: every piece loads at village scale beside a cottage, with no console errors.
- [x] 7.2 Check the starter town in a real new town for each of the 3 layouts (force them through seeds). Verify by screenshot that paths join the buildings to the square, nothing overlaps, and lamps and benches face sensibly.

## 8. Integration

- [x] 8.1 Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Verify all pass.
- [x] 8.2 Play a new starter town in the browser through the welcome card, tracking, and the first tier and level-up. Import a v1 and a v2 fixture and check they open and play. Verify with no console errors, and screenshots of the welcome card, Town panel and a tier card.
- [x] 8.3 Update the README (keys T, H and C; starter town; bars and levels; decorations) and the roadmap memory note. Verify the README's key table matches `input.ts`.

## Workflow follow-up

- Run `/code-review`, fix findings, then commit, archive (syncing specs) and merge into `main`, as for changes 0 and 1.
