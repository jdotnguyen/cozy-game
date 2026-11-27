# Proposal

## Why

The upcoming changes (town economy, supply chains, visitors, progression) draw on shopfronts, food, furniture, vehicles, trains, stalls and boats. Today `npm run import-assets` copies only a hand-written allowlist from five Kenney packs, so each new idea starts with editing the importer and digging through download folders. Bringing every model in once, with correct scales and a way to browse them, lets later work pick any model by name.

## What Changes

- The import script drops its model allowlist and copies **every model and its textures** from 12 Kenney 3D packs: Survival, City Suburban, City Commercial, City Industrial, Nature, Mini Characters, Train, Car, Food, Furniture, Coaster and Watercraft (1,292 models, about 46 MB). All are CC0.
- The importer generates a **typed model catalog**, so code can reference any imported model and a misspelled name fails the type check. The game still downloads only the models it shows.
- Each of the seven new packs gets a **scale** that matches the existing tile grid and character size.
- Furniture Kit colours are remapped to the shared palette, as Nature Kit colours are today, and Furniture Kit models are centred on their tile.
- A **dev-only asset browser** at `/?assets` shows every model in a searchable grid, with its id and size in tiles.
- The credits screen, `CREDITS.md` and the README list all 12 packs.
- The imported files are committed to git as ordinary files (no Git LFS).
- Audio import stays as it is.

Nothing in gameplay changes, and the 127 model and texture files already imported are byte-identical to the downloaded packs. The one visible difference is that meadow flowers and mushrooms, previously drawn as metal by mistake, now show their colours.

## Capabilities

### New Capabilities
- `asset-library`: which model packs the project carries, how any model is referenced and loaded on demand, and the dev-only asset browser.

### Modified Capabilities
- `art-and-audio`: the allowed art set grows to the 12 packs; palette remapping covers Furniture Kit as well as Nature Kit; the unified scale covers the new packs; credits name every pack.

## Impact

- **Code:** `scripts/import-assets.mjs`; `src/assets/` (manifest, palette, tests, new generated catalog); `src/render/models.tsx`, `InstancedModel.tsx`, `LineupScene.tsx`, new asset browser; `src/App.tsx`; `src/ui/CreditsScreen.tsx`; `README.md`.
- **Repository and deploy size:** `public/assets` grows from about 35 MB to about 80 MB, and the production build output grows with it.
- **Local setup:** running the importer now requires all 12 unzipped packs in `~/Downloads` (or `KENNEY_DIR`). Running the game from a fresh clone does not, because the files are committed.
- **Dependencies:** none added.
- **Not affected:** simulation, saves, gameplay and audio.
