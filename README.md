# cozy-game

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

## Project layout

- `src/sim/`: the headless, deterministic game simulation. It is the only place game rules live, and it changes state only through commands.
- `src/render/`: React Three Fiber scene that draws the simulation state.
- `src/ui/`: React HUD, menus and panels.
- `src/assets/`: the asset manifest (pack scales, curated models, footprints), the generated model catalog and the colour palette.
- `src/dev/`: development-only tools (the asset browser).
- `openspec/`: specs (`openspec/specs/`) and changes (`openspec/changes/`).

## Assets

Models are from [Kenney](https://kenney.nl) (CC0) and are committed under `public/assets/<pack>/`, so a fresh clone runs without downloading anything.

### Using a model

Any model can be named as `"<pack>/<file>"`, for example `<Model id="food/bread" />`; a name that does not exist fails the type check. It gets its pack's scale. In `src/assets/manifest.ts`, add an entry to `MODELS` for a game object, or to `MODEL_OVERRIDES` when a model needs its own size everywhere (as the Coaster stalls do).

With `npm run dev` running:

- `http://localhost:5173/?assets`: search and preview every model, with its id and size in tiles.
- `http://localhost:5173/?scene=lineup`: reference models from each pack side by side, for tuning scales (add `&x=`, `&z=` and `&vh=` to zoom in).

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
