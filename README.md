# Cozy Does It

Cozy city builder game with automations. An isometric town-builder for the browser, inspired by Go-Go Town and built with Kenney's CC0 3D assets.

## Requirements

- Node.js 22.12+ or 24+

## Getting started

```bash
npm install
npm run dev             # http://localhost:5173
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm test` | Run the unit tests (Vitest, headless) |
| `npm run lint` | Lint. `src/sim` may not use `Math.random`, React or three.js |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run import-assets` | Re-import every Kenney model and the curated audio (only needed when packs change, see "Assets") |

## Playing

| Key | Action |
| --- | --- |
| WASD / arrows | Walk (pan the camera in build mode) |
| E | Use what is in front of you: chop, pick up, deliver, sell, store |
| F | Manage the workplace next to you (staff, limits, what the stall sells) |
| B | Build mode: buildings (homes, workplaces, fields, the bakery and more), decorations, paths, road, flowerbeds, moving buildings, buying land |
| R | Rotate what you are placing |
| J | Town jobs board: who works where, open vacancies and the delivery queue |
| N | Mayor's Notebook: goals, and the Guide of tips you have seen |
| T | Town panel: the six town bars, their tiers and next rewards, the town level |
| H | Go to the Town Square (from Tourism tier 2) |
| C | Copy the building in front of you or under the pointer (from Culture tier 2) |
| 1–8, X | Pick a backpack slot, drop it |
| Esc | Pause menu, with Settings (this device, and this town) |

New towns start with a small working town beside the Town Square (two cottages with their residents, a forester's hut, sawmill, market stall, courier post, request board and crate), unless "Start with a small town" is turned off. Residents move into cottages and townhouses, arrive along the road and take the oldest open vacancy. Workplaces (forester's hut, sawmill, market stall, courier post) hire when their work piles up, and couriers carry whatever the town needs. A workplace only works while someone works it: the sawmill saws while you or a sawyer stand at it.

The town grows in six bars: Comfort, Commerce, Nature, Industry, Culture and Tourism. Each rises with what the town has (homes, workplaces, decorations, paths and flowerbeds) and what it has done (sales, planks sawn, trees planted, crafts, requests, Notebook goals), and never drops. Each bar has ten tiers: odd tiers unlock a set of decorations, bought with coins from the build menu's Decorations section, and even tiers unlock an ability, such as faster paths, managing workplaces from the jobs board, a sapling brush, picking up piles by walking over them, copying buildings and quick travel. Tiers across all bars add up to the town level, from Hamlet to Cozy Capital, and then to endless stars. Click a Notebook goal to track it in the world.

Visitors arrive by day along the road, walk to the Town Square and shop at staffed stalls for bread, apple pie, birdhouses, lanterns and flower pots, paying half as much again as the plain price. Then they rest near the square and leave, showing how their visit went. Stalls keep these goods for visitors; everything else still sells to the market. A wheat field and a bakery (from the first sale) turn wheat into bread. Tiers add more:
- an orchard and apple pie
- a craft workshop for lanterns and flower pots
- a family house and a warehouse
- a shuttle stop and a train station that bring more visitors
- evening hours for workplaces with a lamp beside them
- auto-selling of surplus stock
- faster regrowth on the town's land

The town's settings set the most visitors at once (0 turns them off) and the auto-sell keep level. Press E at a field, bakery or workshop to put its ingredients in and take out what is ready.

## Playing with friends

Up to three friends can join your town.

- **Host:** press Esc, choose Invite friends, enter your name and Open room, then share the six-letter code. The code stays in the top bar while the room is open. Stop inviting closes the room.
- **Guest:** on the title screen choose Join a friend, enter the code, a name and a character.

Connecting uses the free public PeerJS broker to introduce your browsers, then a direct browser-to-browser link carries the game. There is no relay server, so some strict networks (some school, work or mobile connections) can't connect. The host's device holds the save; guests don't save anything, and the town stops when the host leaves. Players can see each other's IP addresses over the direct link, so share room codes only with friends.

## Project layout

- `src/sim/`: the headless, deterministic game simulation. It is the only place game rules live, and it changes state only through commands. The town economy lives in `features/workplaces.ts`, `features/deliveries.ts` and `features/workers.ts`, production chains in `features/recipes.ts`, and visitors in `features/visitors.ts` and `gateways.ts`; old saves are upgraded by `migrate.ts`.
- `src/render/`: React Three Fiber scene that draws the simulation state.
- `src/ui/`: React HUD, menus and panels.
- `src/assets/`: the asset manifest (pack scales, curated models, footprints), the generated model catalog and the colour palette.
- `src/dev/`: development-only tools (the asset browser and the UI showcase).
- `src/ui/theme/tokens.css` and `src/ui/kit/`: the UI design system. Tokens are the only place colours, type sizes, spacing and motion are defined; the kit holds the shared panel, tabs, chip, list row, toggle and counter.
- `openspec/`: specs (`openspec/specs/`) and changes (`openspec/changes/`).

## Assets

Models are from [Kenney](https://kenney.nl) (CC0) and are committed under `public/assets/<pack>/`, so a fresh clone runs without downloading anything.

### Using a model

Any model can be named as `"<pack>/<file>"`, for example `<Model id="food/bread" />`; a name that does not exist fails the type check. It gets its pack's scale. In `src/assets/manifest.ts`, add an entry to `MODELS` for a game object, or to `MODEL_OVERRIDES` when a model needs its own size everywhere (as the Coaster stalls do).

With `npm run dev` running:

- `http://localhost:5173/?assets`: search and preview every model, with its id and size in tiles.
- `http://localhost:5173/?scene=lineup`: reference models from each pack side by side, for tuning scales (add `&x=`, `&z=` and `&vh=` to zoom in).
- `http://localhost:5173/?ui`: the UI showcase, with the palette and contrast ratios, the type scale, every button role, size and state, and the shared primitives.

### Re-importing

`npm run import-assets` copies every model and texture from these unzipped folders in `~/Downloads` (override with `KENNEY_DIR`) and regenerates `src/assets/catalog.generated.ts`. All twelve 3D packs must be present, or nothing is changed.

| Pack | Folder |
| --- | --- |
| Survival Kit | `kenney_survival-kit` |
| City Kit Suburban | `kenney_city-kit-suburban_20` |
| City Kit Commercial | `kenney_city-kit-commercial_2.1` |
| City Kit Industrial | `kenney_city-kit-industrial_2.0` |
| Nature Kit | `kenney_nature-kit` |
| Mini Characters | `kenney_mini-characters` |
| Train Kit | `kenney_train-kit` |
| Car Kit | `kenney_car-kit` |
| Food Kit | `kenney_food-kit` |
| Furniture Kit | `kenney_furniture-kit` |
| Coaster Kit | `kenney_coaster-kit` |
| Watercraft Kit | `kenney_watercraft-pack` |

Audio is optional and curated: the Kenney `impact-sounds`, `interface-sounds`, `rpg-audio` and `music-jingles` packs, and a few tracks from [Open Lofi](https://github.com/btahir/open-lofi) in `openlofi`. A missing audio folder is skipped.
