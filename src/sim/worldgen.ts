// Seeded map generation (world-generation spec; design.md, Decision 10).
// Flat square grid: water (lakes + one river), sand shores, meadows, forest clusters and rock outcrops,
// with a guaranteed open clearing at spawn and enough reachable trees for the first loop.
import { fbm } from './noise'
import { layGeneratedRoad, placeGeneratedSquare } from './square'
import { chance, nextFloat, nextInt, nextU32 } from './rng'
import { TUNING } from './tuning'
import { Floor, Terrain, type GameState, type TreeEntity, type RockEntity } from './types'
import { addEntity, inBounds, isWalkable, newId, tileIndex } from './world'

export const SPAWN_CLEAR_RADIUS = 7
export const MIN_REACHABLE_TREES = 24

export function generateWorld(s: GameState): void {
  const { w, h } = s.map
  const cx = Math.floor(w / 2)
  const cz = Math.floor(h / 2)
  s.map.spawnX = cx
  s.map.spawnZ = cz

  const lakeSeed = nextU32(s.rng)
  const forestSeed = nextU32(s.rng)
  const meadowSeed = nextU32(s.rng)
  const rockSeed = nextU32(s.rng)
  const t = s.map.terrain
  const distSpawn = (x: number, z: number) => Math.hypot(x - cx, z - cz)

  // 1. Lakes from low-frequency noise, kept away from the spawn clearing.
  for (let z = 0; z < h; z++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(lakeSeed, x, z, 22, 3)
      if (n > 0.7 && distSpawn(x, z) > SPAWN_CLEAR_RADIUS + 6) t[tileIndex(s, x, z)] = Terrain.Water
    }
  }

  // 2. One river: a wobbling walk across the map that passes beside (never through) the clearing.
  carveRiver(s, cx, cz)

  // 3. Sand on land tiles next to water; meadows from noise.
  for (let z = 0; z < h; z++) {
    for (let x = 0; x < w; x++) {
      const i = tileIndex(s, x, z)
      if (t[i] === Terrain.Water) continue
      if (nextToWater(s, x, z)) t[i] = Terrain.Sand
      else if (fbm(meadowSeed, x, z, 14, 2) > 0.6) t[i] = Terrain.Meadow
    }
  }

  // The Town Square beside spawn, before anything else can be in its way (town-square spec).
  const square = placeGeneratedSquare(s)

  // 4. Forest clusters and rock outcrops on dry land outside the clearing.
  for (let z = 1; z < h - 1; z++) {
    for (let x = 1; x < w - 1; x++) {
      const i = tileIndex(s, x, z)
      if (t[i] === Terrain.Water || t[i] === Terrain.Sand) continue
      if (distSpawn(x, z) <= SPAWN_CLEAR_RADIUS) continue
      const forest = fbm(forestSeed, x, z, 12, 3)
      if (forest > 0.6 && chance(s.rng, 0.55 + (forest - 0.6))) {
        placeTree(s, x, z)
        continue
      }
      const rock = fbm(rockSeed, x, z, 7, 2)
      if (rock > 0.74 && chance(s.rng, 0.5)) placeRock(s, x, z)
    }
  }

  // The road from the square to the map edge clears whatever forest or rock it crosses.
  if (square) layGeneratedRoad(s, square)

  ensureRocks(s, cx, cz)
  ensureReachableTrees(s, cx, cz)
}

function nextToWater(s: GameState, x: number, z: number): boolean {
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx
      const nz = z + dz
      if (inBounds(s, nx, nz) && s.map.terrain[tileIndex(s, nx, nz)] === Terrain.Water) return true
    }
  }
  return false
}

function carveRiver(s: GameState, cx: number, cz: number): void {
  const { w, h } = s.map
  const horizontal = nextFloat(s.rng) < 0.5
  const len = horizontal ? w : h
  const span = horizontal ? h : w
  const side = nextFloat(s.rng) < 0.5 ? -1 : 1
  const centre = horizontal ? cz : cx
  const minOffset = SPAWN_CLEAR_RADIUS + 6
  const offset = minOffset + nextInt(s.rng, 0, Math.max(0, Math.floor(span / 3) - minOffset))
  let pos = centre + side * offset
  const halfWidth = 1 + (nextFloat(s.rng) < 0.5 ? 1 : 0)
  for (let a = 0; a < len; a++) {
    // Drift, but never toward the clearing past the minimum offset.
    pos += nextInt(s.rng, -1, 1) * (nextFloat(s.rng) < 0.6 ? 1 : 0)
    const limit = centre + side * minOffset
    if (side > 0) pos = Math.max(pos, limit)
    else pos = Math.min(pos, limit)
    pos = Math.max(2, Math.min(span - 3, pos))
    for (let k = -halfWidth; k <= halfWidth; k++) {
      const b = pos + k
      const x = horizontal ? a : b
      const z = horizontal ? b : a
      if (inBounds(s, x, z)) s.map.terrain[tileIndex(s, x, z)] = Terrain.Water
    }
  }
}

function placeTree(s: GameState, x: number, z: number): TreeEntity | null {
  const i = tileIndex(s, x, z)
  if (s.map.occupant[i] || s.map.terrain[i] === Terrain.Water || s.map.floor[i] !== Floor.None) return null
  return addEntity<TreeEntity>(s, {
    id: newId(s), kind: 'tree', x, z, stage: 'tree', hp: TUNING.chopsPerTree, grow: 0, growTotal: 0, planted: false,
    variant: nextInt(s.rng, 0, 9) < 7 ? 0 : 1,
  })
}

function placeRock(s: GameState, x: number, z: number): RockEntity | null {
  const i = tileIndex(s, x, z)
  if (s.map.occupant[i] || s.map.terrain[i] === Terrain.Water || s.map.floor[i] !== Floor.None) return null
  return addEntity<RockEntity>(s, { id: newId(s), kind: 'rock', x, z, variant: nextInt(s.rng, 0, 2), hits: 0 })
}

/** Guarantee at least one rock outcrop (stone for paths). */
function ensureRocks(s: GameState, cx: number, cz: number): void {
  const rocks = Object.values(s.entities).filter((e) => e.kind === 'rock').length
  if (rocks >= 3) return
  const angle = nextFloat(s.rng) * Math.PI * 2
  const r = SPAWN_CLEAR_RADIUS + 5
  const ox = Math.round(cx + Math.cos(angle) * r)
  const oz = Math.round(cz + Math.sin(angle) * r)
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (Math.abs(dx) + Math.abs(dz) <= 1) {
    if (s.map.terrain[tileIndex(s, ox + dx, oz + dz)] !== Terrain.Water) placeRock(s, ox + dx, oz + dz)
  }
}

/** Tiles reachable on foot from spawn (BFS over walkable tiles). */
export function reachableFrom(s: GameState, sx: number, sz: number): Uint8Array {
  const seen = new Uint8Array(s.map.w * s.map.h)
  const queue: number[] = [tileIndex(s, sx, sz)]
  seen[queue[0] as number] = 1
  while (queue.length) {
    const i = queue.pop() as number
    const x = i % s.map.w
    const z = (i - x) / s.map.w
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx
      const nz = z + dz
      if (!inBounds(s, nx, nz)) continue
      const ni = tileIndex(s, nx, nz)
      if (seen[ni] || !isWalkable(s, nx, nz)) continue
      seen[ni] = 1
      queue.push(ni)
    }
  }
  return seen
}

/** Trees the player can stand next to, starting from spawn. */
export function countReachableTrees(s: GameState): number {
  const reach = reachableFrom(s, s.map.spawnX, s.map.spawnZ)
  let n = 0
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'tree' || e.stage !== 'tree') continue
    const adj = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => {
      const nx = e.x + (dx as number)
      const nz = e.z + (dz as number)
      return inBounds(s, nx, nz) && reach[tileIndex(s, nx, nz)] === 1
    })
    if (adj) n++
  }
  return n
}

/** Plant a ring of trees just outside the clearing until enough are reachable. */
function ensureReachableTrees(s: GameState, cx: number, cz: number): void {
  let tries = 0
  while (countReachableTrees(s) < MIN_REACHABLE_TREES && tries < 400) {
    tries++
    const angle = nextFloat(s.rng) * Math.PI * 2
    const r = SPAWN_CLEAR_RADIUS + 1 + nextFloat(s.rng) * 5
    const x = Math.round(cx + Math.cos(angle) * r)
    const z = Math.round(cz + Math.sin(angle) * r)
    if (!inBounds(s, x, z)) continue
    const i = tileIndex(s, x, z)
    if (s.map.terrain[i] === Terrain.Water || s.map.terrain[i] === Terrain.Sand) continue
    // Keep trees sparse here so they never wall in the clearing.
    let crowded = false
    for (let dz = -1; dz <= 1 && !crowded; dz++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx || dz) && s.map.occupant[tileIndex(s, x + dx, z + dz)]) { crowded = true; break }
    }
    if (!crowded) placeTree(s, x, z)
  }
}
