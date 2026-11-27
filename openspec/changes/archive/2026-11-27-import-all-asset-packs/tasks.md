# Tasks

## 1. Import every pack

- [x] 1.1 Rewrite the pack table in `scripts/import-assets.mjs` for the 12 packs (design.md table and decision 1): discover all GLBs, textures into `<pack>/Textures/`, licences; sorted output; validate every pack before deleting anything. Verify with a Vitest test in `scripts/` that runs the planning step against a temporary fixture folder: all files planned, and a missing pack or missing referenced texture fails with its name before any write.
- [x] 1.2 Generate `src/assets/catalog.generated.ts` (`CATALOG`, `PACK_INFO`, `PackId`, `CatalogId`) from the same plan, and generate the pack list in `CREDITS.md` from the pack titles and urls. Verify by test on the fixture that names are sorted and match the planned files, and check each of the 12 urls opens the right Kenney page.
- [x] 1.3 Run `npm run import-assets`. Verify the summary reports 1,292 models, `git status` shows no modification to the previously committed GLB and texture files, and a second run produces no further change.

## 2. Reference any model

- [x] 2.1 In `src/assets/manifest.ts`, replace `PACK_SCALE` and the Nature special case with `PACK_RULES` (scale, recolor, center; starting scales from design.md decision 4), type `m()` file names against the catalog, and add `ModelRef` and a cached `modelDef`. Update `modelUrl` and `modelScale` to take `ModelRef`. Verify `npm run typecheck` passes, a deliberately misspelled catalog id and curated file name each fail it, and record the typecheck time before and after.
- [x] 2.2 Update `render/models.tsx` and `render/InstancedModel.tsx` to use `ModelRef`, one shared recolour function cached by pack and material name, and Furniture centring applied once per source. Verify with unit tests for the recolour cache and the centring offset on an off-centre fixture mesh.
- [x] 2.3 Add Furniture Kit entries to `src/assets/palette.ts` for all 15 of its materials. Verify the extended manifest test finds no unmapped material across every Nature and Furniture model.
- [x] 2.4 Extend `src/assets/manifest.test.ts`: the catalog and the files on disk match in both directions, every texture referenced by any model exists, and `modelDef` returns the curated entry or a cached default. Verify `npm test` passes.

## 3. Scale calibration

- [x] 3.1 Add a test that computes world-space bounds from GLB accessor bounds and node transforms and asserts the art-and-audio scale scenarios (car, locomotive, chair, food, stall, boat, track, against character and cottage heights). Verify it passes at the chosen scales.
- [x] 3.2 Add a reference row per new pack to `LineupScene`, tune `PACK_RULES` scales by eye, and save a screenshot to `docs/lineup.png`. Verify in the browser at `/?scene=lineup` that every row loads with no console errors and furniture sits centred on its tile.
- [x] 3.3 Show the lineup screenshot to the user and apply any scale changes they ask for. Verify their sign-off, with the scale tests still passing.

## 4. Asset browser

- [x] 4.1 Build `src/dev/AssetBrowser.tsx` per design.md decision 5 (search, pack filter, 48 per page, shared canvas previews, per-card error boundary), mounted for `?assets` by a development-only lazy import in `App.tsx`. Put the search, filter and paging logic in a pure function with unit tests.
- [x] 4.2 Add the detail view: copyable id, size in tiles, preview on the tile grid beside a character. Verify in the browser: searching "boat", paging through each pack, opening an off-centre furniture model and a train track piece, and temporarily breaking one file to see only that card fail.
- [x] 4.3 Verify the asset-library production scenarios: `npm run build` output has no asset browser chunk, `npm run preview` with `?assets` shows the title screen, and playing a town requests no file from the seven new packs (network log).

## 5. Credits and docs

- [x] 5.1 Make `ui/CreditsScreen.tsx` list the 3D packs from `PACK_INFO`. Verify all 12 appear on the credits screen.
- [x] 5.2 Update `README.md`: the 12 pack folders, that assets are committed so a clone runs without them, the import command's description, `?assets` and `?scene=lineup`. Verify the documented commands run as written.

## 6. Integration

- [x] 6.1 Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`; verify all pass.
- [x] 6.2 Play an existing town in the browser and compare with `docs/world-medium.png`; verify nothing looks different (other than the accepted Nature prop colour fix) and the console has no errors.
