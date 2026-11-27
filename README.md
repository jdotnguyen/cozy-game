# cozy-game

Cozy city builder game with automations. An isometric town-builder for the browser, inspired by Go-Go Town and built with Kenney's CC0 3D assets.

## Requirements

- Node.js 22.12+ or 24+
- The Kenney asset packs unzipped in your Downloads folder (see "Assets")

## Getting started

```bash
npm install
npm run import-assets   # copies the used Kenney models into public/assets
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
| `npm run import-assets` | Copy allowlisted Kenney GLBs into `public/assets/` |

## Project layout

- `src/sim/`: the headless, deterministic game simulation. It is the only place game rules live, and it changes state only through commands.
- `src/render/`: React Three Fiber scene that draws the simulation state.
- `src/ui/`: React HUD, menus and panels.
- `src/assets/`: the asset manifest (model paths, scales, footprints) and colour palette.
- `openspec/`: specs and the change plan (`openspec/changes/add-single-player-slice`).

## Assets

Assets are from [Kenney](https://kenney.nl) (CC0). `npm run import-assets` expects these unzipped folders in `~/Downloads` (override with `KENNEY_DIR`):
`kenney_city-kit-suburban_20`, `kenney_city-kit-commercial_2.1`, `kenney_survival-kit`, `kenney_nature-kit` and `kenney_mini-characters`.
