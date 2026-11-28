// A* on the tile grid with 8 directions and no corner-cutting past blocked tiles. Step cost is
// tile distance / tile speed, so path tiles are "faster ground": workers use them only when the
// whole route is quicker (design.md, Decision 8; workers spec).
import { TUNING } from './tuning'
import type { GameState } from './types'
import { hasAbility } from './tiers'
import { isWalkable, tileIndex, tileSpeed } from './world'

const DIRS: readonly [number, number, number][] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
]

const MAX_EXPANSIONS = 12000

class MinHeap {
  private keys: number[] = []
  private vals: number[] = []
  get size() {
    return this.keys.length
  }
  push(key: number, val: number) {
    const k = this.keys
    const v = this.vals
    let i = k.length
    k.push(key)
    v.push(val)
    while (i > 0) {
      const p = (i - 1) >> 1
      if ((k[p] as number) <= key) break
      k[i] = k[p] as number
      v[i] = v[p] as number
      i = p
    }
    k[i] = key
    v[i] = val
  }
  pop(): number {
    const k = this.keys
    const v = this.vals
    const top = v[0] as number
    const lastK = k.pop() as number
    const lastV = v.pop() as number
    if (k.length) {
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        let mk = lastK
        if (l < k.length && (k[l] as number) < mk) { m = l; mk = k[l] as number }
        if (r < k.length && (k[r] as number) < mk) m = r
        if (m === i) break
        k[i] = k[m] as number
        v[i] = v[m] as number
        i = m
      }
      k[i] = lastK
      v[i] = lastV
    }
    return top
  }
}

/** Cost of one step between adjacent tiles: distance / average speed of the two tiles. */
function stepCost(s: GameState, ax: number, az: number, bx: number, bz: number, dist: number): number {
  return dist / ((tileSpeed(s, ax, az) + tileSpeed(s, bx, bz)) / 2)
}

/**
 * Quickest route from (sx, sz) to any goal tile. Returns tile indices from the first step to the
 * goal (empty if already there), or null if unreachable within the search budget. The start tile
 * may be blocked (e.g. a character standing at a building edge); goal tiles must be walkable.
 */
export function findPath(s: GameState, sx: number, sz: number, goals: number[]): number[] | null {
  const { w } = s.map
  const start = tileIndex(s, sx, sz)
  const goalSet = new Set(goals.filter((g) => isWalkable(s, g % w, Math.floor(g / w))))
  if (goalSet.size === 0) return null
  if (goalSet.has(start)) return []
  // Admissible heuristic: octile distance at the fastest possible speed.
  const gx: number[] = []
  const gz: number[] = []
  for (const g of goalSet) { gx.push(g % w); gz.push(Math.floor(g / w)) }
  const maxSpeed = hasAbility(s, 'fasterPaths') ? TUNING.pathSpeedMultiplierUpgraded : TUNING.pathSpeedMultiplier
  const h = (x: number, z: number) => {
    let best = Infinity
    for (let i = 0; i < gx.length; i++) {
      const dx = Math.abs(x - (gx[i] as number))
      const dz = Math.abs(z - (gz[i] as number))
      const d = Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)
      if (d < best) best = d
    }
    return best / maxSpeed
  }
  const g = new Map<number, number>([[start, 0]])
  const came = new Map<number, number>()
  const open = new MinHeap()
  open.push(h(sx, sz), start)
  const closed = new Set<number>()
  let expansions = 0
  while (open.size) {
    const cur = open.pop()
    if (closed.has(cur)) continue
    if (goalSet.has(cur)) {
      const path: number[] = []
      for (let n: number | undefined = cur; n !== undefined && n !== start; n = came.get(n)) path.push(n)
      return path.reverse()
    }
    closed.add(cur)
    if (++expansions > MAX_EXPANSIONS) return null
    const cx = cur % w
    const cz = (cur - cx) / w
    const cg = g.get(cur) as number
    for (const [dx, dz, dist] of DIRS) {
      const nx = cx + dx
      const nz = cz + dz
      if (!isWalkable(s, nx, nz)) continue
      if (dx && dz && (!isWalkable(s, cx + dx, cz) || !isWalkable(s, cx, cz + dz))) continue // no corner cutting
      const ni = nz * w + nx
      if (closed.has(ni)) continue
      const ng = cg + stepCost(s, cx, cz, nx, nz, dist)
      if (ng < (g.get(ni) ?? Infinity)) {
        g.set(ni, ng)
        came.set(ni, cur)
        open.push(ng + h(nx, nz), ni)
      }
    }
  }
  return null
}

/** Walkable tiles adjacent (8-way) to a footprint: where a character stands to use it. */
export function approachTiles(s: GameState, x: number, z: number, w = 1, d = 1): number[] {
  const out: number[] = []
  for (let tz = z - 1; tz <= z + d; tz++) {
    for (let tx = x - 1; tx <= x + w; tx++) {
      const inside = tx >= x && tx < x + w && tz >= z && tz < z + d
      if (!inside && isWalkable(s, tx, tz)) out.push(tileIndex(s, tx, tz))
    }
  }
  return out
}

/** Total travel time (ticks) of a path from (sx, sz), for tests and planning. */
export function pathTime(s: GameState, sx: number, sz: number, path: number[], speed: number, tickHz: number): number {
  let t = 0
  let px = sx
  let pz = sz
  for (const i of path) {
    const x = i % s.map.w
    const z = Math.floor(i / s.map.w)
    t += stepCost(s, px, pz, x, z, Math.hypot(x - px, z - pz)) / speed
    px = x
    pz = z
  }
  return t * tickHz
}
