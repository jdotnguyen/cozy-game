# Proposal

## Why

Workers today are taught one job by demonstration, then given a painted work area or a courier route by hand. That is a lot of setup per person, and nothing adapts when the town's needs change. This change turns the town into a small economy. Buildings that need hands hire residents. Work flows to where demand is. Couriers deliver whatever the town needs from one shared queue. This is the base that the starter town and town levels (change 1b), visitors and supply chains (change 2) and co-op (change 3) build on.

## What Changes

- **BREAKING: workplaces replace jobs.** The forester's hut, sawmill, market stall and courier post have staff slots. Residents work at a workplace, not at a job. Demonstrations ("I can do that!"), taught jobs, painted work areas and courier routes are removed. Every resident can work anywhere.
- **Demand and vacancies.** Each workplace measures its own workload, smoothed over a short window. When the workload outgrows its staff, it posts a vacancy. Jobless residents take the oldest open vacancy, with no priorities. Each morning, workers the town placed move to where demand has shifted. Workers the player assigned by hand are pinned and stay put.
- **Workplaces work only when worked.** A workplace produces only while staff are on duty or while the player works it by hand:
  - The sawmill saws while a sawyer, or the player, stands at it. Before the first resident arrives, the player runs it.
  - The market stall keeper sells the items ticked in the stall's panel. Planks are ticked by default. The player can still sell instantly by hand.
  - The forester's hut (new) chops mature trees and replants saplings within a radius.
- **Deliveries.** Blueprints, the sawmill and the stall post what they need, and full workplace outputs post a "store" job. All of these go into one town-wide queue. Couriers from a courier post (new) take the oldest job they can do right now. A job that can't be done yet keeps its place. If no courier claims a job within the courier fallback delay, the source workplace's own staff carry it. Anything the player delivers by hand counts towards the queued jobs.
- **Homes.** Cottages house 1 resident. A new townhouse, using the unused two-storey house model, houses 2. New residents arrive along the road.
- **Daily routine.** Residents walk to work at dawn and home at dusk. Workplaces are unstaffed at night, though the player can still work them by hand. Jobless residents wait at the Town Square during the day.
- **Town Square and road.** Every town gets one Town Square and a road from a fixed entry tile on the map edge. The square is a walkable 3×3 plaza that can be moved but not built. Road tiles are fast like paths, can be painted, extended or removed in build mode, and refund like paths. Only the entry tile is fixed. Visitors use them in change 2.
- **Business cards and management.** Walking up to a workplace shows a card with its staff, vacancies and today's output or takings. Pressing F, or clicking the building, opens Manage:
  - remove or assign a worker
  - pin or unpin a worker
  - set the staff limit
  - pick the stall's goods
- **Jobs board.** J opens a town jobs board listing vacancies and deliveries. A delivery can be cancelled. Closing a vacancy lowers that workplace's staff limit.
- **Deposits.** E at a building that needs particular items takes them from anywhere in the backpack: blueprints, the sawmill, and saplings at the forester's hut. Storage and the market stall take the highlighted slot, or the item last picked up.
- **Settings page.** The pause menu's settings become a Settings page with two tabs:
  - **This device:** volumes and ambient occlusion.
  - **This town:** courier fallback delay, morning rebalancing and Notebook visibility.

  Every setting has a one-line description, its default and a reset. The new-town screen shows the town settings under "Advanced".
- **Old saves are upgraded** (save format 2). Residents become jobless, routes and work areas are dropped, and the sawmill and stall become unstaffed workplaces. A Town Square and a road are added where they fit.
- **The Notebook's goals change.** "Teach a townsperson a job" becomes economy goals such as building a forester's hut and a courier post and getting residents working. The request board is unchanged.

Not in this change:
- **The max-visitors setting** arrives with visitors in change 2, so the Settings page never shows a control that does nothing.
- **Coaster stall art** (its awning faces away from the camera) is fixed when stalls become buildings in change 2.

## Capabilities

### New Capabilities
- `workplaces`: workplace buildings, staff slots and limits, demand, vacancies, hiring, morning rebalancing, pinning, the business card and Manage panel, and the jobs board's vacancies.
- `deliveries`: the town delivery queue, couriers and courier posts, claiming, blocked jobs, the staff fallback, player hand deliveries and cancelling.
- `town-square`: the Town Square plaza and the road from the map edge, including generation, painting and placement rules.
- `settings`: the Settings page, per-device and per-town settings, descriptions, defaults and reset, and the Advanced section of the new-town screen.

### Modified Capabilities
- `workers`:
  - Removed: demonstrations, remembered job unlocks and work areas.
  - Changed: cottages bring residents along the road; townhouses house two.
  - Added: daily routine, and jobless residents waiting at the square.
  - Kept: quickest routes and harmless quirks.
- `wood-production`: the sawmill saws only while worked; the forester's hut is added.
- `economy`: the stall's hand sale uses the highlighted slot, and the staffed stall sells the ticked items that couriers stock.
- `inventory`: a building that needs items takes them from the whole backpack, while storage and the stall take the highlighted slot.
- `day-night-cycle`: townsfolk keep a daily routine. The player's speed, production rates and prices are still unaffected by the time of day.
- `hud`: the pause menu opens the Settings page; business cards and the jobs board are added.
- `mayor-notebook`: the goal examples change from teaching a job to the economy.
- `save-game`: the save covers workplaces, deliveries, the square, the road and town settings, and older saves are upgraded.
- `land-ownership`: the everything-unlocked option no longer mentions teaching jobs.
- `world-generation`: generation adds the Town Square and the road.
- `art-and-audio`: the forester's hut, courier post and Town Square are assembled from kit pieces.

## Impact

- **Simulation (`src/sim`):**
  - `workers.ts` is rewritten. New `workplaces.ts`, `deliveries.ts`, `square.ts` and `migrate.ts` are added.
  - `types.ts`, `buildings.ts`, `tuning.ts`, `newgame.ts`, `worldgen.ts`, `economy.ts`, `production.ts`, `storage.ts`, `building.ts`, `notebook.ts` and `hooks.ts` change.
  - Seven commands are removed and seven added.
- **Game and UI:**
  - `saves.ts` (format 2 and the upgrade) and `session.ts` change; `hints.ts` gains business cards.
  - New Settings page, jobs board and Manage panel.
  - `Panels.tsx`, `Hud.tsx`, `SetupScreen.tsx`, `BuildMenu.tsx`, `Residents.tsx` and `BuildTools.tsx` change; `WorkerTools.tsx` is removed.
- **Art:** `manifest.ts` gains composites for the forester's hut, courier post and Town Square. The townhouse uses `houseTwoStorey`. Road tiles get their own look.
- **Tests:** the worker, economy and slice tests are largely rewritten. New tests cover deliveries, vacancies, the upgrade, road generation and settings.
- **Determinism:** a seed now also generates a square and a road, so new towns differ from the same seed in version 1. Existing saves are upgraded, not regenerated.
