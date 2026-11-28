# Proposal: New-game start and progression

## Why

A new town starts as an empty field, and the economy only comes alive after a long stretch of hand work. Once it runs, nothing marks progress except coins and a charm number that does nothing. Players need a living town on day one, a light touch of guidance, and goals worth growing toward. Change 1 made the economy automatic, so now is the time to give it a start and a direction.

## What Changes

- **Starter town.** New towns start with a small working town beside the Town Square:
  - 2 cottages, each with a jobless resident who is hired automatically
  - a forester's hut, sawmill, market stall, courier post, request board and crate
  - paths, lamps and benches

  It is placed from a few hand-made layouts, picked by seed, rotated and fitted to free owned land. A "Start with a small town" toggle on the new-town screen defaults to on. Existing saves get no starter town.
- **First-time tips.** One short line (about 12 words) shows the first time something happens, with "Got it" and an optional 1–2 line "More". A new town opens with one welcome card that points to the first goal. Seen tips are listed by topic in a new **Guide** tab of the Notebook. **Show tips** and **Reset tips** are device settings.
- **Objective tracking.** Clicking a Notebook goal tracks it, one goal at a time:
  - the target's tiles get a subtle tint
  - an arrow at the screen edge points to it when it is off-screen
  - a chime plays when the goal completes

  For goals that need a building, the Build button pulses and the menu entry is marked until a blueprint exists; then the blueprint is the target. Tracking is personal and isn't saved.
- **Six town bars** replace charm: Comfort, Commerce, Nature, Industry, Culture and Tourism.
  - Each bar's score is the highest value it has ever reached, so it never drops.
  - Each bar has 10 tiers. Odd tiers unlock a themed decoration set; even tiers unlock a real ability, preferring quality-of-life automations; tier 10 is a headline unlock plus a landmark.
  - Tier 1 of every bar is reachable in the first session.
  - Notebook goals boost their bar, and tiers gate the build menu. Land stays bought with coins.
- **Decoration sets.** New decorations made from the imported Kenney packs, bought with coins in a Decorations section of the build menu. Each piece adds to its set's bar.
- **Town level.** Levels 1–10 (Hamlet to Cozy Capital) come from combined bar progress, followed by endless gift-only stars. A level-up gives a gift and a celebration: a jingle, cheering residents and a card. Levels unlock nothing.
- **Tier rewards shipped now.**
  - All six tier-2 abilities: faster paths, manage from anywhere, planting brush, auto-pickup, copy building and quick travel to the square.
  - The decoration sets for tiers 1, 3 and 5.
  - Every other row of the 60-row tier table (in design.md) is a placeholder that gives a coin gift until a later change delivers it. Towns that already passed that tier then get the unlock automatically.
- **Notebook.** Goals are reworked for a town that already has a starter economy:
  - goals for buildings the starter town provides are skipped in such towns
  - each goal belongs to a bar
  - the panel gains a Goals and Guide tab pair
- **HUD.** The top bar shows the town level badge instead of charm, and the badge opens a Town panel with the six bars. A small Build button joins the HUD.
- **BREAKING (save format 3):** charm is removed and the progression state is added. Version 2 towns upgrade:
  - their bars start at what the town already has
  - reached tiers are unlocked without retroactive gifts
  - all goals stay visible

## Capabilities

### New Capabilities
- `starter-town`: the hand-made starting town placed beside the Town Square in new towns, and its toggle.
- `tips`: first-time tips, the welcome card, and the Guide that lists seen tips by topic.
- `objective-tracking`: tracking one Notebook goal in the world with a tile tint, an edge arrow, Build-button hints and a completion chime.
- `town-progression`: the six bars, their scoring, tiers and rewards, tier-gated abilities, town level, stars and celebrations.
- `decorations`: themed decoration sets bought with coins, how they are unlocked, placed, removed, and what they add to bars.

### Modified Capabilities
- `mayor-notebook`: reworked goal list aware of the starter town, bar boosts, click-to-track, and the Goals/Guide tabs.
- `hud`: the town level badge replaces charm, plus a Build button and the Town panel.
- `request-board`: the Town charm requirement is removed (replaced by the bars).
- `settings`: Show tips and Reset tips on the This device tab.
- `building`: the build menu's Decorations section, tier-locked entries that say what unlocks them, and marked entries for tracked goals.
- `land-ownership`: "Everything unlocked" also unlocks every decoration set and tier ability.
- `save-game`: the save contains progression instead of charm, plus the upgrade from version 2.

## Impact

- **Sim (`src/sim`):**
  - new `starterTown.ts`, `features/progression.ts` and `features/decorations.ts`, plus `features/tierAbilities` behaviour wired into existing features (movement, piles, paint, travel)
  - charm removed from `building.ts`, `buildings.ts`, `tuning.ts`, `types.ts` and `newgame.ts`
  - notebook goals rewritten
  - `migrate.ts` gains `migrateV2`
  - new commands: `plantSaplings`, `travelToSquare` and `placeDecoration`, reusing `placeBlueprint` where possible
  - new events: `tierReached`, `levelUp` and `star`
- **Game/UI:**
  - tips catalogue and device storage
  - tracking state in the session UI
  - Town panel, level badge, Build button, Guide tab, welcome card, tip card, edge arrow, tile tint
  - Decorations section in the build menu, copy-building key, manage from anywhere
  - setup screen toggle, Settings device rows
- **Art and audio:** decoration set models curated from the packs at unified scale, the starter-town lineup, and celebration jingle and chime sounds from the Kenney audio already imported.
- **Saves:** format 3, with a safety copy of version 2 saves as before.
