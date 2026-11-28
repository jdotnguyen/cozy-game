# Tasks

## 1. Fixtures and the new state model

- [x] 1.1 Before any state change, capture version 1 fixture saves from the current code into `src/sim/fixtures/`. Use a small test-only script that drives the sim through commands: a fresh town, a slice town with a chopper area, a planter area, a courier route and a stall keeper, and a town with a courier caught mid-delivery. Verify each file passes today's `validateSave`.
- [x] 1.2 Update `types.ts` per design decision 1: resident, building and state fields, `Vacancy`, `Delivery`, `Floor.Road`, `formatVersion: 2` and `settings.rules`. Remove `Job`, `JobKind`, `offer`, `demos`, `residentId`, `keeperId` and `unlockedJobs`. Verify `npm run typecheck` reports errors only in code later tasks rewrite, and list those files in the task notes.
- [x] 1.3 Add `workplace` and `home` to `BuildingDef`, and add the forester's hut, courier post, townhouse and Town Square to `BUILDINGS`, with costs, sizes and unlocks from design decision 2. Add the new tuning values: demand window, per-worker figures, radius, targets, `storeAt`, fallback default and range, and the action cap. Update `buildingEntity()` and `newGame()` defaults. Verify with `tuning.test.ts` relationship checks, for example that the townhouse costs less per resident but more in total.

## 2. Town Square and road

- [x] 2.1 Generate the square and road in `worldgen.ts` per design decision 12: square placement, straight-line choice, the A* fallback, clearing trees and rocks, and `town.roadEntry`. Verify with `worldgen.test.ts` across 50 seeds and all sizes: the square is near spawn without covering it, the road is connected over land from the square to an edge tile, the same seed gives the same result, and the starting-area guarantees still hold.
- [x] 2.2 Make road tiles behave like paths in movement and A*. Add `paintFloor` `'road'` with path cost and refund, refuse the entry tile, and keep the square out of the build menu and `pickUpBuilding` while letting the move tool move it. Verify with `building.test.ts` cases for painting, removing and refunding road, the entry refusal, and moving the square.
- [x] 2.3 Change `spawnResident` to arrive at `roadEntry`, falling back to the square and then the door, and give townhouses two residents (`homeOf`). Verify with `workers.test.ts` cases for road arrival, the unreachable-entry fallbacks, and a townhouse bringing two residents.
- [x] 2.4 Render road tiles (their own paving) and the Town Square composite, add the forester's hut, courier post and Town Square composites to `manifest.ts`, map the townhouse to `houseTwoStorey`, and add all four to the lineup scene. Verify in the browser at `/?scene=lineup` and in a new town: they load with no console errors, at village scale, and the square and road are visible from spawn.

## 3. Workplaces, demand and vacancies

- [x] 3.1 Implement the workplaces system (order 20, once a second): raw workload per type, smoothing, desired staff, vacancy reconciliation and oldest-first hiring by `joblessSince` (design decisions 3 and 4). Verify with unit tests for the workplaces spec's "Spike ignored", "Sustained workload", "Post and withdraw", "Oldest first" and "Nothing to fill" scenarios, and a test that distance does not change who is hired.
- [x] 3.2 Implement morning rebalancing at dawn, respecting pins and the `morningRebalance` setting (design decision 5). Verify with the "Demand moved overnight" and "Pinned stays" scenarios, plus rebalancing switched off.
- [x] 3.3 Implement `assignWorker`, `removeWorker`, `setPinned` and `setStaffLimit`, including releasing workers when the limit drops (unpinned and newest first). Verify with tests for "Assign from the jobless pool", "Remove", "Slot full" and "Limit caps staff", and that a rejected command leaves state unchanged.

## 4. Routine and role behaviour

- [x] 4.1 Rewrite the resident planner: night and home, jobless waiting at the square, the napper quirk, the re-tuned action cap and `atHome` (design decision 6). Keep `stepWalk`, `inReach` and pathfinding. Verify with tests for the daily routine's "Dawn" and "Dusk" scenarios, and the existing napper output-parity test passing with the new cap.
- [x] 4.2 Implement the forester (replant first, then chop within the radius, store into `out`, blocked reasons) and E at the hut (saplings in, logs out). Verify with tests for "Forester at work", "Replanting", "Chopper with no trees" and "Output full".
- [x] 4.3 Make the sawmill saw only while worked, by an on-duty sawyer or a player in reach, and add the sawyer role. Verify with production tests for "Process logs" (player stays), "Unattended sawmill waits" and a sawyer working it, with the rate unchanged.
- [x] 4.4 Make the stall keeper sell only ticked items while on duty, add `setStallItems`, and change E at the stall to the highlighted slot, then the last picked-up item. Verify with economy tests for "Unattended sale", "Unticked items stay put", "Highlighted slot decides" and "Sell planks".
- [x] 4.5 Remove demonstrations: `demonstrate` and `onDemonstration`, `offer` and `demos`, the seven old commands, and the `offer` and `jobAssigned` events. Add the `hired` event, reusing the offer sound, and update `sounds.ts` and the hint and status text. Verify that `grep` finds none of the removed names in `src/`, and that `npm run typecheck` and `npm test` pass for the sim.

## 5. Deliveries

- [x] 5.1 Implement posting and trimming (order 22): blueprint, sawmill and stall shortfalls in carry-sized deliveries, store jobs from outputs at `storeAt`, and trimming the newest unclaimed when inbound exceeds the need (design decision 8). Verify with the deliveries spec's "Blueprint needs planks" and "Output fills up" scenarios, and "Player beats the courier" for the trimming.
- [x] 5.2 Implement the courier post, the claim pass (oldest doable, reservation, nearest source or storage) and courier trips (design decisions 7 and 9). Verify with "Blocked delivery keeps its place", "Claimed once" and "Courier fetches logs for the sawmill".
- [x] 5.3 Implement the staff fallback after `courierFallbackSecs`, including that crates and sheds never fall back. Verify with "No courier post" at the default delay, and with 10 s and 120 s settings.
- [x] 5.4 Implement "not lost" (reassigned, removed, workplace gone, dusk) and `cancelDelivery`. Verify with "Reassigned mid-delivery" and "Cancel a stuck delivery", plus a soak test that runs a three-day busy town and checks that every log and plank is conserved, and records its run time.

## 6. Notebook, unlocks and the end-to-end loop

- [x] 6.1 Replace `GOALS` with the list in design decision 16, add the `employed` stat, and unlock the three new buildings with `firstCottage` (all of them in sandbox mode). Verify with notebook tests for "Economy goal" and the existing goal-progress tests.
- [x] 6.2 Rewrite `slice.test.ts` for the new loop: chop, then sawmill (standing to saw), stall, sell, cottage, the resident is hired, forester's hut, courier post, the town earns coins hands-free for a day, craft, request, townhouse, buy land. Verify it passes from a fresh town with no coins and no Notebook rewards.

## 7. Save format 2

- [x] 7.1 Implement `migrateV1` in `src/sim/migrate.ts` and register it as `MIGRATIONS[1]`. `SAVE_FORMAT_VERSION` becomes 2 (design decision 15). Verify against each task 1.1 fixture:
  - residents are jobless, and anything they carried is now a pile
  - no routes, areas or `unlockedJobs` remain
  - the stall's `sells` is `['plank']`
  - the square is on free owned land, and the road touches no existing tile
  - items and coins are conserved
  - `validateSave` passes, and the town ticks for a day without errors
- [x] 7.2 Cover "No room for a road" with a fixture whose square is walled in, and check that residents then arrive at the square. Verify by test.
- [x] 7.3 Write the v1 safety copy before the first v2 autosave, and update the save round-trip test for the new state. Verify with `saves.test.ts` (fake IndexedDB) that the copy exists once and that round trips are equal.

## 8. Settings

- [x] 8.1 Add the settings registry (design decision 13) and `setTownSetting`, with range checks from the registry. Verify with tests for "Out of range", "Exported town keeps its settings" (through `exportText` and `parseSaveText`) and the fallback delay taking effect.
- [x] 8.2 Build the Settings page with the This device and This town tabs, descriptions, defaults and reset, opened from the pause menu, and remove the inline controls from the pause menu. Add the setup screen's collapsed Advanced section. Verify in the browser: "Open settings", "Reset one setting", "Another town" for device settings, and "Set before starting".

## 9. Interface

- [x] 9.1 Add `usePortrait` (design decision 14) and the workplace business card in `hints.ts` and `WorldHints.tsx`, with blocked reasons. Verify with `hints.test.ts` cases for staffed, unstaffed and output-full cards, and in the browser that "Walking up to the sawmill" shows the portrait, name and planks sawn today.
- [x] 9.2 Build the Manage panel (F or click): staff with remove and pin, assign from jobless residents, staff limit, today and yesterday, stall ticks, and the hut radius ring. Verify in the browser for each of the four workplace types, including "Open Manage".
- [x] 9.3 Build the jobs board (J and a HUD button) with vacancies (close) and deliveries (cancel, with states and blocked reasons). Verify in the browser for "Toggle the board", "Close a vacancy" and cancelling a delivery.
- [x] 9.4 Update residents: hidden at home, idle at the square, the new resident panel, and the idle indicator only with a reason. Remove `WorkerTools.tsx`, the `area` and `route` modes and `areaDraft`, and add the road brush and the hut radius preview in `BuildTools`. Verify in the browser over one full in-game day that residents commute, work, go home and return at dawn, with no console errors.

## 10. Integration

- [x] 10.1 Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Verify all pass.
- [x] 10.2 Play a new town in the browser from start to a hands-free income (sawmill, stall, cottage, hut, courier post). Then load one of the task 1.1 fixtures, imported as a file, and play it for a day. Verify there are no console errors, the Notebook goals complete, and nothing in the upgraded town is missing.
- [x] 10.3 Update `README.md` (project layout, F and J keys, Settings) and the saved roadmap note. Verify the documented keys work as written.

## Workflow follow-up

- Before archiving, update the `Purpose` lines of `openspec/specs/workers/spec.md` and `openspec/specs/economy/spec.md`, which still describe learning jobs by watching and the slice's only currency.
- Archive the change after review.
