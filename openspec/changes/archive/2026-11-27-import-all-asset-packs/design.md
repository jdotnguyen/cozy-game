# Design

## Context

- `scripts/import-assets.mjs` holds a per-pack allowlist and texture list for five packs, validates everything, then deletes and re-copies `public/assets/<pack>/`. It also imports audio and music and writes `CREDITS.md`.
- `src/assets/manifest.ts` is hand-written: `MODELS` maps a game id to pack, file, per-model scale, yaw and footprint; `PACK_SCALE` normalises each pack to one unit per tile; `modelUrl` builds the path.
- Nature recolouring exists twice (`render/models.tsx` and `render/InstancedModel.tsx`), cached by material name alone.

Observed in the downloaded packs (2026-11-27):

| Pack id | Folder | Models | GLB folder | Textures | Notes |
|---|---|---|---|---|---|
| survival | kenney_survival-kit | 80 | GLB format | colormap, variation-a | |
| suburban | kenney_city-kit-suburban_20 | 40 | GLB format | colormap, variation-a/b/c | |
| commercial | kenney_city-kit-commercial_2.1 | 41 | GLB format | colormap, variation-a/b | |
| industrial | kenney_city-kit-industrial_2.0 | 37 | GLB format | colormap, variation-a/b/c | some off-centre pivots |
| nature | kenney_nature-kit | 329 | GLTF format | none | named flat materials, all 23 already in the palette remap |
| characters | kenney_mini-characters | 43 | GLB format | colormap | 20 skinned and animated |
| train | kenney_train-kit | 103 | GLB format | colormap | track pieces have grid-snapping pivots |
| car | kenney_car-kit | 50 | GLB format | colormap | |
| food | kenney_food-kit | 200 | GLB format | colormap | |
| furniture | kenney_furniture-kit | 140 | GLTF format | none | 15 named materials; 129 pivots off-centre |
| coaster | kenney_coaster-kit | 183 | GLB format | colormap | track pieces have grid-snapping pivots |
| watercraft | kenney_watercraft-pack | 46 | GLB format | colormap | |

The Train Kit's long `railroad-*` pieces are modelled 1 unit below their pivot and extend from one end (z 0 to 4), so whatever places them must raise them by 1; `track` is centred and sits on the ground.

No model requires a glTF extension or has a missing texture. All licences are CC0. The 127 model and texture files already committed from five of these packs are byte-identical to the downloads.

## Goals / Non-Goals

**Goals:**
- Any model is usable by name, with typo safety and no runtime cost for unused models.
- Existing visuals do not change, with one exception accepted by the user: Nature props drawn with instancing (meadow flowers, mushrooms) were rendered fully metallic, which blackened parts of them. They now show their palette colours.

**Non-Goals:**
- Using the new models in gameplay, or adding curated entries and footprints for them (each later change adds what it places).
- Compressing or merging models (gltf-transform, texture atlases).
- Choosing between texture colour variations at runtime. The variation images are copied only.
- Any audio change.

## Decisions

### 1. Discover files instead of listing them
Each pack declares `title`, `url`, `folder` and `glbDir`. The importer takes every `*.glb` in `glbDir`, every image in `<glbDir>/Textures` and `Models/Textures` (written to `<pack>/Textures/`), and `License.txt`. Validation still happens for all packs before any deletion: the folder exists, it has at least one GLB, and every image a GLB references is among the files to copy. Lists are sorted so output is deterministic.
*Alternative:* keep an allowlist and extend it. Rejected: it is the friction this change removes. A model renamed upstream is caught by the existing manifest test.

Existing pack ids are kept (`characters` for Mini Characters), so current paths do not move.

### 2. Generated catalog, used mostly as types
The importer writes `src/assets/catalog.generated.ts` (committed): `CATALOG` (pack id to file names) and `PACK_INFO` (title, url). It derives `PackId` and `CatalogId` (`"<pack>/<file>"`).
`manifest.ts` accepts `ModelRef = ModelId | CatalogId`. `modelDef(ref)` returns the curated entry, or builds a default one (pack scale, footprint 1×1, pack recolour and centring flags), **cached per ref** because renderers memoise on the definition object. The curated `m(pack, file)` helper types `file` against the pack. `Model`, `InstancedModel` and preload take `ModelRef`.
The manifest imports the catalog with `import type`, so the name list only reaches the bundle through the dev browser; `PACK_INFO` is the one value the credits screen imports.
*Alternatives:* `import.meta.glob` over `public/` (public files are not part of the module graph, and it gives no types); a hand entry per model (1,292 entries).

### 3. Per-pack rendering rules
A `PACK_RULES` table holds `scale`, `recolor` and `center`, replacing `PACK_SCALE` and the Nature special case in `m()`.
- **Recolour:** one shared function with a remap per pack (Nature, Furniture) and a material cache keyed by pack and material name, since both packs use names like `wood`. Furniture needs new palette entries (metals, glass, fabrics, lamp). Recoloured copies are non-metallic: Nature Kit files declare metalness 1.
- **Centre:** Furniture only. When preparing the loaded source, offset its children so the horizontal bounding-box centre is at the origin, once per URL, so both the single and instanced paths agree. Other packs keep native pivots, because Train and Coaster track pivots are what make pieces snap to the grid.

### 4. Starting scales
Derived from measured model bounds against a character about 1.07 tiles tall and a cottage about 1.87 tall. Final values are tuned by eye in the lineup scene; a test enforces the ranges in the art-and-audio spec by reading GLB accessor bounds through node transforms.

| Pack | Scale | Reference result |
|---|---|---|
| industrial | 2.25 | same grid as the other City Kits |
| train | 1.0 | track 1 tile wide; locomotive 1.66 tall, 2.6 long |
| car | 0.75 | sedan 0.98 tall, 1.9 long |
| food | 0.4 | whole pie 0.38 wide |
| furniture | 1.4 | chair 0.66 tall |
| coaster | 1.0 | track on the 1-unit grid; stalls overridden (below) |
| watercraft | 0.6 | small fishing boat 2.3 long |

The four Coaster stalls are overridden to scale 2 with a 2×2 footprint (user's choice at sign-off), so they stand about 2.8 to 3.8 tiles tall and their awnings overhang the front by about 0.4. The override is keyed by catalog id, so the game and the asset browser agree.

Existing scales are unchanged. Left for the change that first places them: oversized Nature crops (a carrot is taller than a character), large Industrial buildings and very small food items.

### 5. Asset browser
`src/dev/AssetBrowser.tsx`, loaded with a lazy dynamic import behind `import.meta.env.DEV`, so production builds drop it. An HTML grid with search and pack filter, **paged at 48**, drawing previews through one shared canvas with drei `View` (one WebGL context per card would exceed browser limits). Selecting a card shows the id with a copy button, the size in tiles from the scaled bounding box, and the model on a tile grid beside a character. An error boundary wraps each preview.
*Alternative:* copy Kenney's preview PNGs. Rejected: more committed files, and they would not show our scale or colours.

The existing `?scene=lineup` scene gains a row of reference models per new pack for scale sign-off.

### 6. Plain git
Files are committed normally; `.gitattributes` already marks GLB and PNG as binary. Git LFS was rejected by the user's decision to keep clones and deploys working with no extra setup.

## Risks / Trade-offs

- [About 46 MB of binaries enter git history permanently] → Accepted. Commit the import once, after scales and script are final, to avoid repeated copies.
- [Deploy output grows to about 80 MB] → Only referenced files are downloaded by players.
- [The 1,292-member id union slows type checking] → Check `npm run typecheck` time after generating; if it is a problem, narrow `ModelRef` to a per-pack generic.
- [Furniture centring or recolour looks wrong on some models] → Check them in the asset browser; the rules are data and can be overridden per file in `MODEL_OVERRIDES`. A single curated entry cannot override them, because they are applied once to the loaded file that every use shares.
- [A pack update changes an existing model] → The re-import shows it as a git diff before commit.

## Migration Plan

No data migration. Saves store game entity types, not model paths. Rollback is reverting the commits.
