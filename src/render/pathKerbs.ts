// Where kerbs go on path tiles (connected-paths design, Decision 2). Pure, with no three.js, so the
// rule is unit-tested on its own. Path tiles are drawn as a grey slab with a raised kerb along every
// edge that doesn't meet something a path joins (another path, the road, the Town Square), plus a
// small corner cap where a path turns, so the kerb line stays unbroken.

/** A tile side. North is -z, east +x, south +z, west -x. */
export type Side = 'n' | 'e' | 's' | 'w'
/** A tile corner, named by the two sides that meet there. */
export type Corner = 'ne' | 'se' | 'sw' | 'nw'

export interface PathKerbs {
  /** Path tile indices. */
  slabs: number[]
  /** A kerb along one side of a path tile. */
  edges: { tile: number; side: Side }[]
  /** A kerb cap in one corner of a path tile. */
  caps: { tile: number; corner: Corner }[]
}

export const SIDE_STEP: Record<Side, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] }
const SIDES: Side[] = ['n', 'e', 's', 'w']
const CORNERS: [Corner, Side, Side][] = [['ne', 'n', 'e'], ['se', 's', 'e'], ['sw', 's', 'w'], ['nw', 'n', 'w']]

/**
 * The slabs, kerbs and caps for a map `w` by `h` tiles. `isPath` says which tiles are paths;
 * `joins` says which tiles a path runs into without a kerb (it should include every path tile).
 * Tiles off the map never join. The result depends only on the inputs: no chance involved.
 */
export function pathKerbs(w: number, h: number, isPath: (i: number) => boolean, joins: (i: number) => boolean): PathKerbs {
  const out: PathKerbs = { slabs: [], edges: [], caps: [] }
  const at = (x: number, z: number) => (x >= 0 && z >= 0 && x < w && z < h ? z * w + x : -1)
  const joined = (x: number, z: number) => {
    const i = at(x, z)
    return i >= 0 && joins(i)
  }
  for (let z = 0; z < h; z++) {
    for (let x = 0; x < w; x++) {
      const i = z * w + x
      if (!isPath(i)) continue
      out.slabs.push(i)
      const open: Partial<Record<Side, boolean>> = {}
      for (const side of SIDES) {
        const [dx, dz] = SIDE_STEP[side]
        open[side] = joined(x + dx, z + dz)
        if (!open[side]) out.edges.push({ tile: i, side })
      }
      // An inner corner: both neighbours across it are paths (so their kerbs meet here), but the
      // tile between them doesn't join. Next to road or square there is no kerb to meet.
      for (const [corner, a, b] of CORNERS) {
        const [ax, az] = SIDE_STEP[a]
        const [bx, bz] = SIDE_STEP[b]
        const pa = at(x + ax, z + az)
        const pb = at(x + bx, z + bz)
        if (pa < 0 || pb < 0 || !isPath(pa) || !isPath(pb)) continue
        if (!joined(x + ax + bx, z + az + bz)) out.caps.push({ tile: i, corner })
      }
    }
  }
  return out
}
