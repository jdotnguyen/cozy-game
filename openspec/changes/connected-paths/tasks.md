# Tasks

## 1. Kerb rule

- [x] 1.1 Add `src/render/pathKerbs.ts`: a pure function from floor, map size and a "joins" test to slab, edge-kerb and corner-cap lists, with no three.js (design, Decision 2). Verify with `src/render/pathKerbs.test.ts`:
  - a single tile gets 4 kerbs
  - a straight lane gets side kerbs and closed ends
  - an L shape gets one corner cap on the inside of the turn
  - a T and a crossing get caps only where the diagonal is open
  - a 2-wide lane and a 3×3 plaza get no inner kerbs
  - a path next to road or square tiles has no kerb on that edge
  - the same input always gives the same output

## 2. Path renderer

- [x] 2.1 Sample the slab and kerb colours from the Suburban colour texture at the pixels `path-short` uses, and add them to `PALETTE` as `pathSlab` and `pathKerb`. Verify by opening the lineup scene, where a drawn tile sits beside a `pathTile` model and their colours match.
- [x] 2.2 Replace the path branch of `src/render/Floors.tsx` with three instanced meshes: a flat slab, and low boxes for the raised kerb and its corner caps, fed by `pathKerbs`. Use the Town Square's footprint, from `town.squareId` and `map.occupant`, and road tiles as joining neighbours. Remove the random model and rotation choice; leave the road and flowerbeds as they are. Verify that `npm run typecheck` and `npm run lint` pass, and that no `tileHash` call remains in the path branch.
- [x] 2.3 Add a row of path shapes to `src/render/LineupScene.tsx`: straight, L, T, crossing, 2-wide lane, 3×3 plaza, a path meeting the road and a path meeting the square. Tune the raised kerb's width and height by eye. Verify with a screenshot of `/?scene=lineup` in which every shape's kerb line is unbroken.

## 3. Starter layouts

- [x] 3.1 In `src/sim/starterTown.test.ts`, add the frame check (design, Decision 4): every non-lamp piece's front touches a path or the square's side, and each layout's paths form one connected group that reaches row 0 beside the square. Verify that it fails on the current layouts and names the five pieces.
- [x] 3.2 Fix `STARTER_LAYOUTS` in `src/sim/starterTown.ts`. Turn the Courtyard cottages at (3, 1) and (9, 1) to rotation 2, and the Street benches at (6, 3) and (8, 3) to rotations 3 and 1. Move the Street crate from (9, 2) to (9, 3) at rotation 0. Verify that the frame check passes and that the existing starter-town, balance and fits-every-seed tests still pass.
- [x] 3.3 Add the world check: over the existing many-seeds sample, the placed buildings' world fronts touch a path, road or square tile, and the placed paths form one network touching the square. Verify that it passes with `npx vitest run src/sim/starterTown.test.ts`.

## 4. Integration

- [ ] 4.1 Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`, and verify that all pass.
- [ ] 4.2 In the browser, start new towns for seeds that give each layout: MEADOW-0 (Lane), MEADOW-1 (Street) and MEADOW-5 (Courtyard). Then paint an L and a 2-wide lane, and remove a tile from the middle of a lane. Verify with screenshots that kerbs are unbroken, absent where a path meets the road or square, and update when a tile is removed, and that the console shows no errors.

## Workflow follow-up

- Implement only after `new-game-progression` is archived and merged into `main`, on a `feat/connected-paths` branch.
- Archive this change once checks and the browser pass are done, syncing the `building` and `starter-town` specs, then merge into `main`.
