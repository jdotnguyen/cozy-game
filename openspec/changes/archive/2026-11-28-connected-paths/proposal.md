# Proposal

## Why

Path tiles don't join up. Each one is drawn as a Suburban "path-short" slab, picked at random between two models and turned a random quarter turn. The slab has kerbs painted on only two edges, so kerbs land across lanes and gaps open between tiles. The starter town from `new-game-progression` puts a dozen paths on screen in the first second, so the first thing a new player sees looks broken. Some starter buildings also face away from every path, so even joined paths wouldn't lead to their fronts.

## What Changes

- Paths are drawn as one joined surface: a grey slab with an orange kerb only along edges that face something a path can't join. Neighbouring path tiles, road tiles and the Town Square join without a kerb. Inner corners get a small kerb cap so the kerb line stays unbroken. This covers single lanes, T-junctions, crossings, wide streets and anything the player paints.
- The random choice of path model and turn is removed.
- In the starter layouts, the five pieces that face away from every path are fixed:
  - the two Courtyard cottages and the Street layout's two centre benches are turned to face one
  - the Street crate, which no path touches, moves one tile to face the back street
- Every starter layout must pass two checks, in every side, mirror and offset it can be fitted with:
  - each building's front touches a path, the road or the square
  - its paths form one network that reaches the square
- No change to saves, the simulation's rules or walking speed: only how paths are drawn, and the starter layouts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `building`: painted paths are drawn joined to neighbouring path, road and square tiles, with a kerb wherever they face anything else.
- `starter-town`: starter buildings face a path, and the starter paths form one network that reaches the square. This capability is added by `new-game-progression`, so that change must be archived first.

## Impact

- `src/render/Floors.tsx`: the path renderer is replaced. The road and flowerbeds are unchanged.
- `src/sim/starterTown.ts`: four rotations and one move in `STARTER_LAYOUTS`.
- `src/sim/starterTown.test.ts`: the front and network checks.
- `src/render/LineupScene.tsx`: a path-shapes row for checking by eye.
- The `pathTile` and `pathStones` manifest entries are no longer used by the game, only by the lineup scene.
- Depends on `new-game-progression` being archived and merged.
