# Design

## Context

See proposal.md for why. The current state:

- `src/render/Floors.tsx` draws each path tile as an instanced model: `pathTile` (Suburban `path-short`) for about a quarter of tiles and `pathStones` for the rest, each at a random quarter turn from `tileHash`.
- `path-short` is a flat quad about 1 cm thick. Its grey slab and two orange kerbs are painted into the pack's colour texture, not modelled.
- The Suburban pack has only straight path pieces: no corner, T, crossing or end. The Nature Kit has a complete dirt-path set, and the Coaster Kit a grey set with theme-park railings. Neither matches the grey kerbed look chosen for the town.
- The road is drawn as flat instanced quads (`RoadTiles`, 0.96 of a tile) and is left as it is.
- The Town Square is a building entity whose 3×3 footprint is stored in `map.occupant`, keyed by `town.squareId`. Its tiles are not road.
- Floors already redraw when `navVersion` changes, which painting, removing and building all bump.
- Starter layouts (`STARTER_LAYOUTS` in `src/sim/starterTown.ts`) give each piece a rotation in the layout's frame: 0 faces +z (away from the square), 1 faces −x, 2 faces −z (toward the square) and 3 faces +x. They are fitted by a quarter turn per side, an optional mirror and a sideways shift.

## Goals / Non-Goals

**Goals:**

- Paths of any shape the player can paint draw correctly from a single rule.
- The rule is pure and unit-tested apart from three.js.
- Starter layouts are checked by a test, so a future layout that breaks the rules fails CI.

**Non-Goals:**

- Restyling the road, the square or flowerbeds.
- More than one path style, such as dirt or stepping stones. That would be a separate brush in a later change.
- Any change to the simulation's rules, walking speed or saves.

## Decisions

### 1. Draw the kerbed slab in code, not from models

Each path tile is a grey slab quad. Orange kerb strips are added along the edges that need one, and small square caps at inner corners.

- **Over the Suburban models:** they have no corner, T or crossing pieces, so no choice of model and rotation can join a bend. That is why the old code fell back to chance.
- **Over the Nature Kit dirt set:** it is complete, but it is a different, rural look, and its tiles carry their own grass corners, which clash with meadow and sand ground.
- **Over a 16- or 47-piece tileset made in a 3D tool:** edge strips and corner caps give the same result for every shape, including wide streets and plazas, with three primitives and no new assets.

The slab and kerb colours are sampled once from the Suburban colour texture at the pixels `path-short` uses, and stored in `PALETTE` as `pathSlab` and `pathKerb`. The kerb's width matches its share of the original texture, about an eighth of a tile.

The kerb is raised slightly above the slab, a few hundredths of a tile, so it reads as a real kerb with a thin lit top and a shaded side. Kerbs and corner caps are therefore low boxes rather than flat quads. Width and height are tuned by eye in the lineup scene.

### 2. The rule: an 8-neighbour mask, computed by a pure function

A new render-side module, `src/render/pathKerbs.ts`, has no three.js. Given the floor array, the map width and height, and a "joins" test, it returns three lists: slabs, edge kerbs (tile and side) and corner caps (tile and corner).

- **Joins:** a neighbour joins if it is a path tile, a road tile, or a tile whose occupant is the Town Square. Off-map tiles don't join.
- **Edge kerb:** placed on each of the four sides whose neighbour does not join.
- **Corner cap:** placed at a corner when both tiles beside it are paths but the diagonal tile does not join. Those two paths each have a kerb running into the corner, and the cap joins them, so the kerb line stays unbroken at the turn of an L-shaped lane or a T. Beside road or square there is no kerb to meet, so no cap (review fix).
- **Outer corners** need nothing extra: the two full-length strips overlap there.

Everything is a function of the floor and occupants, with no hashing or chance, so the same town always looks the same (spec: Paths join up).

`Floors.tsx` turns the three lists into three instanced meshes: slab, kerb strip and corner cap. It rebuilds them when `navVersion` changes, as the road does today. The slab sits at the height the old models used. The kerb and cap boxes stand on it, so they never share a plane with it and cannot z-fight. All three receive shadows; the kerbs are too low to be worth casting them.

The flowerbed instancing is untouched. The `pathTile` and `pathStones` manifest entries stay, because the lineup scene still uses them as size references.

### 3. Building fronts come from rotation

A piece's front is the row of tiles just outside its footprint on the side its rotation faces. For example, a piece at rotation 0 has its front at z + depth. Lamps have no front: they light all round, and the spec exempts them.

Five pieces fail this check today:
- the Courtyard cottages at (3, 1) and (9, 1): turned to face the square (rotation 2), where the row-0 path runs
- the Street benches at (6, 3) and (8, 3): turned to face the centre connector (rotations 3 and 1)
- the Street crate at (9, 2): no path touches any side of it, so it moves to (9, 3), facing the back street (rotation 0)

None of these changes a footprint, and the moved crate's new tile is free. The layouts' Comfort totals are unchanged, so the balance tests from `new-game-progression` still hold.

### 4. Check layouts both in the frame and in the world

`starterTown.test.ts` gains two kinds of check.

**Frame check.** For each layout, it verifies the front rule and the network rule (the paths form one 4-connected group with a tile in row 0 beside the square's columns) in the layout's own frame.
- Fitting is a rigid quarter turn plus an optional mirror, so passing in the frame implies passing in every fitting. This checks every side, mirror and offset without enumerating them.
- The front rule allows a path, or the square's side (row −1 at columns 6..8).

**World check.** It runs over the existing many-seeds sample. It reads the placed buildings' world rotations and the map's floor and occupants, and checks the same two rules. This catches a mistake in the fitting maths, for example a mirror that flips the wrong rotations, which the frame check can't see.

## Risks / Trade-offs

- [Raised kerbs (top at 0.055 of a tile) hide flat ground overlays drawn lower: the brush marker, the placement footprint, the forester ring, the owned-land border] → Those overlays sit at `OVERLAY_Y` (0.07), above the kerb tops (review fix).

- [The drawn slab looks flatter or plainer than the textured model] → The colours come from the model's own texture. The lineup scene gets a row of path shapes (straight, L, T, crossing, 2-wide, 3×3 plaza, a path meeting the road and the square), and kerb width and height are tuned there before the browser check.
- [Rebuilding instances on every `navVersion` bump costs time on large painted towns] → At most 4 kerbs and 4 caps per path tile, and the road already rebuilds the same way. The pure function runs in linear time over the floor.
- [Z-fighting where a kerb meets the road's inset tiles or the square's base] → Kerbs only appear on edges that don't join, so none borders road or square. The slab sits at the same height the old models used.
- [A future layout uses a piece with no clear front, such as a fence] → The front rule exempts lamps by type. Adding another exemption is a one-line change, and the test names the failing piece.

## Migration Plan

None. Saves are unchanged. Old towns draw their existing paths joined the next time they load. Rollback is reverting the renderer.
