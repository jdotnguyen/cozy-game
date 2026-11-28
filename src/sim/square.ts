// The Town Square and the road from the map edge (town-square spec; design.md, Decision 12).
// Generation lays a straight road where it can; the save upgrade lays one only over free tiles.
import { makeBuilding } from './construct'
import { Floor, Terrain, type BuildingEntity, type GameState } from './types'
import { inBounds, removeEntity, tileIndex } from './world'

export const SQUARE_SIZE = 3

const dry = (s: GameState, x: number, z: number) => inBounds(s, x, z) && s.map.terrain[tileIndex(s, x, z)] !== Terrain.Water

function squareFits(s: GameState, x: number, z: number, needFloorless: boolean): boolean {
  for (let dz = 0; dz < SQUARE_SIZE; dz++) for (let dx = 0; dx < SQUARE_SIZE; dx++) {
    const tx = x + dx
    const tz = z + dz
    if (!dry(s, tx, tz)) return false
    const i = tileIndex(s, tx, tz)
    if (s.map.occupant[i]) return false
    if (needFloorless && s.map.floor[i] !== 0) return false
  }
  return true
}

function addSquare(s: GameState, x: number, z: number): BuildingEntity {
  const b = makeBuilding(s, 'townSquare', x, z, 0)
  s.town.squareId = b.id
  return b
}

/**
 * Generation: the square sits beside spawn (south first, then east, north, west) without covering
 * the spawn tile. Called before forests and rocks are placed, so only water can be in the way.
 */
export function placeGeneratedSquare(s: GameState): BuildingEntity | null {
  const { spawnX: sx, spawnZ: sz } = s.map
  const origins: [number, number][] = [
    [sx - 1, sz + 2], // south: centre 3 tiles below spawn
    [sx + 2, sz - 1], // east
    [sx - 1, sz - 4], // north
    [sx - 4, sz - 1], // west
  ]
  for (const [x, z] of origins) if (squareFits(s, x, z, false)) return addSquare(s, x, z)
  return null
}

/** The four straight road starts (tile just outside the middle of each side) and their step. */
function roadStarts(b: BuildingEntity): { x: number; z: number; dx: number; dz: number }[] {
  const mx = b.x + Math.floor(b.w / 2)
  const mz = b.z + Math.floor(b.d / 2)
  return [
    { x: mx, z: b.z - 1, dx: 0, dz: -1 }, // N
    { x: b.x + b.w, z: mz, dx: 1, dz: 0 }, // E
    { x: mx, z: b.z + b.d, dx: 0, dz: 1 }, // S
    { x: b.x - 1, z: mz, dx: -1, dz: 0 }, // W
  ]
}

const onEdge = (s: GameState, x: number, z: number) => x === 0 || z === 0 || x === s.map.w - 1 || z === s.map.h - 1

/** Straight line from a start to the map edge, or null if it crosses water. */
function straightLine(s: GameState, st: { x: number; z: number; dx: number; dz: number }): number[] | null {
  const out: number[] = []
  let x = st.x
  let z = st.z
  while (inBounds(s, x, z)) {
    if (!dry(s, x, z)) return null
    out.push(tileIndex(s, x, z))
    if (onEdge(s, x, z)) return out
    x += st.dx
    z += st.dz
  }
  return null
}

/** 4-neighbour BFS from the square's surrounding tiles to the nearest edge tile, over tiles `ok` allows. */
function bfsToEdge(s: GameState, b: BuildingEntity, ok: (x: number, z: number) => boolean): number[] | null {
  const prev = new Int32Array(s.map.w * s.map.h).fill(-2)
  const queue: number[] = []
  for (const st of roadStarts(b)) {
    if (!inBounds(s, st.x, st.z) || !ok(st.x, st.z)) continue
    const i = tileIndex(s, st.x, st.z)
    if (prev[i] !== -2) continue
    prev[i] = -1
    queue.push(i)
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q] as number
    const x = i % s.map.w
    const z = (i - x) / s.map.w
    if (onEdge(s, x, z)) {
      const path: number[] = []
      for (let k = i; k !== -1; k = prev[k] as number) path.push(k)
      return path.reverse()
    }
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const nx = x + dx
      const nz = z + dz
      if (!inBounds(s, nx, nz) || !ok(nx, nz)) continue
      const ni = tileIndex(s, nx, nz)
      if (prev[ni] !== -2) continue
      prev[ni] = i
      queue.push(ni)
    }
  }
  return null
}

function layRoad(s: GameState, tiles: number[]): void {
  for (const i of tiles) {
    const occ = s.map.occupant[i]
    const e = occ ? s.entities[occ] : undefined
    if (e && (e.kind === 'tree' || e.kind === 'rock')) removeEntity(s, e.id)
    s.map.floor[i] = Floor.Road
  }
  s.town.roadEntry = tiles[tiles.length - 1] ?? null
  s.navVersion++
}

/**
 * Generation: the shortest straight road over land from the square to an edge (ties N, E, S, W),
 * else the shortest route over land. Trees and rocks on the road are removed.
 */
export function layGeneratedRoad(s: GameState, square: BuildingEntity): void {
  let best: number[] | null = null
  for (const st of roadStarts(square)) {
    const line = straightLine(s, st)
    if (line && (!best || line.length < best.length)) best = line
  }
  best ??= bfsToEdge(s, square, (x, z) => dry(s, x, z) && s.map.occupant[tileIndex(s, x, z)] !== square.id)
  if (best) layRoad(s, best)
}

/** Save upgrade: nearest free, dry, owned, floorless 3x3 to the start point, in growing rings. */
export function placeSquareNear(s: GameState, owned: (x: number, z: number) => boolean): BuildingEntity | null {
  const { spawnX: cx, spawnZ: cz } = s.map
  const maxR = Math.max(s.map.w, s.map.h)
  for (let r = 0; r < maxR; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
      const x = cx - 1 + dx
      const z = cz - 1 + dz
      let allOwned = true
      for (let j = 0; j < SQUARE_SIZE && allOwned; j++) for (let i = 0; i < SQUARE_SIZE; i++) if (!owned(x + i, z + j)) { allOwned = false; break }
      if (allOwned && squareFits(s, x, z, true)) return addSquare(s, x, z)
    }
  }
  return null
}

/** Save upgrade: a road from the square to the nearest edge using only free, floorless dry tiles. */
export function layUpgradeRoad(s: GameState, square: BuildingEntity): void {
  const path = bfsToEdge(s, square, (x, z) => {
    if (!dry(s, x, z)) return false
    const i = tileIndex(s, x, z)
    return !s.map.occupant[i] && s.map.floor[i] === Floor.None
  })
  if (path) layRoad(s, path)
  else s.town.roadEntry = null
}

export function townSquare(s: GameState): BuildingEntity | null {
  const e = s.town.squareId ? s.entities[s.town.squareId] : undefined
  return e && e.kind === 'building' ? e : null
}

/** A tile on the square for someone to wait on, spread by an index so people don't stack. */
export function squareTile(s: GameState, n: number): number | null {
  const b = townSquare(s)
  if (!b) return null
  const k = ((n % (b.w * b.d)) + b.w * b.d) % (b.w * b.d)
  return tileIndex(s, b.x + (k % b.w), b.z + Math.floor(k / b.w))
}
