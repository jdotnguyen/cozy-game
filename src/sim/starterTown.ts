// The starter town: a small working town placed beside the Town Square in new towns (starter-town
// spec; design.md, Decision 5). Hand-made layouts are fitted by side, mirroring and offset to free
// owned land; if none fits, the town starts empty and says so on its first tick.
import { BUILDINGS, rotatedSize } from './buildings'
import { makeBuilding } from './construct'
import { addItem } from './inventory'
import { skipStarterGoals } from './features/notebook'
import { spawnResident } from './features/workers'
import { createRng, hashString, nextInt, type RngState } from './rng'
import { system } from './systems'
import { Floor, Terrain, type BuildingType, type GameState, type Rotation } from './types'
import { inBounds, isOwned, removeEntity, tileIndex } from './world'

export interface StarterPiece {
  type: BuildingType
  /** Minimum corner of the footprint in the layout's frame, at `rot`. */
  x: number
  z: number
  rot: Rotation
}

export interface StarterLayout {
  name: string
  pieces: StarterPiece[]
  /** Path tiles [x, z] in the layout's frame. */
  paths: [number, number][]
}

/*
 * The layout frame: the Town Square sits just "above" row 0, at columns 6..8 (rows -3..-1). Row 0
 * runs along the square's side; rows grow away from it. Rotation 0 faces +z (away from the square),
 * 2 faces the square, 1 faces -x and 3 faces +x.
 */
const SQUARE_COL = 7
const row = (z: number, x0: number, x1: number): [number, number][] => Array.from({ length: x1 - x0 + 1 }, (_, i) => [x0 + i, z])
const col = (x: number, z0: number, z1: number): [number, number][] => Array.from({ length: z1 - z0 + 1 }, (_, i) => [x, z0 + i])
const p = (type: BuildingType, x: number, z: number, rot: Rotation): StarterPiece => ({ type, x, z, rot })

export const STARTER_LAYOUTS: StarterLayout[] = [
  {
    // A lane running away from the square, homes nearest it and work at the far end.
    name: 'Lane',
    paths: [...row(0, 3, 11), ...col(7, 1, 10)],
    pieces: [
      p('cottage', 4, 1, 3), p('cottage', 8, 1, 1),
      p('requestBoard', 6, 4, 3), p('lamp', 8, 4, 0),
      p('marketStall', 5, 5, 3), p('courierPost', 8, 5, 1),
      p('bench', 6, 7, 3), p('bench', 8, 7, 1),
      p('sawmill', 5, 8, 3), p('foresterHut', 8, 8, 1),
      p('crate', 6, 10, 3), p('lamp', 8, 10, 0),
    ],
  },
  {
    // Two cross streets: homes by the square, a market row, then the workshops.
    name: 'Courtyard',
    paths: [...row(0, 4, 10), ...col(7, 1, 3), ...row(4, 3, 11), ...col(7, 5, 6), ...row(7, 4, 10)],
    pieces: [
      p('cottage', 3, 1, 3), p('cottage', 9, 1, 1),
      p('lamp', 6, 3, 0), p('lamp', 8, 3, 0),
      p('marketStall', 3, 5, 2), p('bench', 5, 5, 2), p('requestBoard', 6, 5, 3),
      p('crate', 8, 5, 1), p('bench', 9, 5, 2), p('courierPost', 10, 5, 2),
      p('sawmill', 4, 8, 2), p('foresterHut', 9, 8, 2),
    ],
  },
  {
    // A street along the square, with a back street for the workshops.
    name: 'Street',
    paths: [...row(0, 1, 12), ...col(7, 1, 3), ...row(4, 1, 12)],
    pieces: [
      p('cottage', 1, 1, 2), p('marketStall', 4, 1, 2),
      p('lamp', 6, 1, 0), p('bench', 6, 3, 2), p('lamp', 8, 1, 0), p('bench', 8, 3, 2),
      p('requestBoard', 9, 1, 2), p('crate', 9, 2, 2), p('cottage', 10, 1, 2),
      p('sawmill', 2, 5, 2), p('courierPost', 6, 5, 2), p('foresterHut', 10, 5, 2),
    ],
  },
]

/** Furthest sideways shift tried along the square's side. */
export const MAX_STARTER_OFFSET = 6

/** What the starter sawmill and stall hold on day one. */
export const STARTER_STOCK = { sawmillLogs: 20, stallPlanks: 10 }

export const NO_ROOM_NOTICE = 'There was no room beside the Town Square for the starter town'

/** World directions of the four sides, clockwise from south (the frame rotation for that side). */
const SIDE_DIRS: [number, number][] = [[0, 1], [-1, 0], [0, -1], [1, 0]]

interface Placement {
  layout: StarterLayout
  side: number
  mirror: boolean
  offset: number
}

/** One clockwise quarter turn seen from above: east goes to south. */
function turn(a: number, b: number, k: number): [number, number] {
  for (let i = 0; i < k; i++) [a, b] = [-b, a]
  return [a, b]
}

/** A frame tile to world, relative to the square's centre tile. */
function toWorld(cx: number, cz: number, pl: Placement, x: number, z: number): [number, number] {
  let a = x - SQUARE_COL + pl.offset
  if (pl.mirror) a = -a
  const [wa, wb] = turn(a, z + 2, pl.side)
  return [cx + wa, cz + wb]
}

/** A piece's world footprint and rotation. */
function pieceInWorld(cx: number, cz: number, pl: Placement, piece: StarterPiece) {
  const [w, d] = rotatedSize(piece.type, piece.rot)
  const [x0, z0] = toWorld(cx, cz, pl, piece.x, piece.z)
  const [x1, z1] = toWorld(cx, cz, pl, piece.x + w - 1, piece.z + d - 1)
  const mirrored = pl.mirror && piece.rot % 2 === 1 ? ((piece.rot + 2) % 4) : piece.rot
  return { x: Math.min(x0, x1), z: Math.min(z0, z1), rot: ((mirrored + pl.side) % 4) as Rotation }
}

function shuffled<T>(rng: RngState, list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = nextInt(rng, 0, i)
    ;[out[i], out[j]] = [out[j] as T, out[i] as T]
  }
  return out
}

/** Is every tile of a placement free to build on, keeping the spawn point open? */
function fits(s: GameState, cx: number, cz: number, pl: Placement): boolean {
  const usable = (x: number, z: number) => {
    if (!inBounds(s, x, z) || !isOwned(s, x, z)) return false
    const i = tileIndex(s, x, z)
    if (s.map.terrain[i] === Terrain.Water || s.map.floor[i] !== Floor.None) return false
    const occ = s.map.occupant[i]
    const e = occ ? s.entities[occ] : undefined
    return !occ || (!!e && (e.kind === 'tree' || e.kind === 'rock'))
  }
  const { spawnX, spawnZ } = s.map
  const nearSpawn = (x: number, z: number) => Math.abs(x - spawnX) + Math.abs(z - spawnZ) <= 1
  const used = new Set<number>()
  for (const piece of pl.layout.pieces) {
    const at = pieceInWorld(cx, cz, pl, piece)
    const [w, d] = rotatedSize(piece.type, at.rot)
    for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) {
      const x = at.x + dx
      const z = at.z + dz
      if (!usable(x, z) || nearSpawn(x, z)) return false
      used.add(tileIndex(s, x, z))
    }
  }
  let touchesSquare = false
  for (const [px, pz] of pl.layout.paths) {
    const [x, z] = toWorld(cx, cz, pl, px, pz)
    if (!usable(x, z) || used.has(tileIndex(s, x, z))) return false
    if (pz === 0 && Math.abs(px - SQUARE_COL + pl.offset) <= 1) touchesSquare = true
  }
  return touchesSquare
}

/** Which side of the square the road leaves from (-1 if none). */
function roadSide(s: GameState, cx: number, cz: number): number {
  for (let k = 0; k < 4; k++) {
    const [dx, dz] = SIDE_DIRS[k] as [number, number]
    const x = cx + dx * 2
    const z = cz + dz * 2
    if (inBounds(s, x, z) && s.map.floor[tileIndex(s, x, z)] === Floor.Road) return k
  }
  return -1
}

/** The first placement that fits, in seed order. */
export function findStarterPlacement(s: GameState): Placement | null {
  const sq = s.town.squareId ? s.entities[s.town.squareId] : undefined
  if (!sq || sq.kind !== 'building') return null
  const cx = sq.x + 1
  const cz = sq.z + 1
  const rng = createRng(hashString(`${s.settings.seed}:starter`))
  const layouts = shuffled(rng, STARTER_LAYOUTS)
  const mirrors = nextInt(rng, 0, 1) === 0 ? [false, true] : [true, false]
  const road = roadSide(s, cx, cz)
  // The side facing away from the road first, then the two beside it, the road's side last.
  const away = road < 0 ? nextInt(rng, 0, 3) : (road + 2) % 4
  const sides = [away, (away + 1) % 4, (away + 3) % 4, (away + 2) % 4]
  const offsets = [0]
  for (let o = 1; o <= MAX_STARTER_OFFSET; o++) offsets.push(o, -o)
  for (const layout of layouts) {
    for (const side of sides) for (const mirror of mirrors) for (const offset of offsets) {
      const pl = { layout, side, mirror, offset }
      if (fits(s, cx, cz, pl)) return pl
    }
  }
  return null
}

const quiet = { emit: () => {} }

/**
 * Build the starter town (finished), clear nature under it, move residents in, unlock what it has,
 * and skip the Notebook goals it already meets. With no room, the town starts empty instead.
 */
export function placeStarterTown(s: GameState): boolean {
  const pl = findStarterPlacement(s)
  if (!pl) {
    s.settings.starterTown = false
    s.town.starterMissing = true
    return false
  }
  const sq = s.entities[s.town.squareId as string]
  if (!sq || sq.kind !== 'building') return false
  const cx = sq.x + 1
  const cz = sq.z + 1
  const rng = createRng(hashString(`${s.settings.seed}:starter-look`))
  const clear = (x: number, z: number) => {
    const occ = s.map.occupant[tileIndex(s, x, z)]
    if (occ) removeEntity(s, occ)
  }
  for (const [px, pz] of pl.layout.paths) {
    const [x, z] = toWorld(cx, cz, pl, px, pz)
    clear(x, z)
    s.map.floor[tileIndex(s, x, z)] = Floor.Path
  }
  const homes = []
  for (const piece of pl.layout.pieces) {
    const at = pieceInWorld(cx, cz, pl, piece)
    const [w, d] = rotatedSize(piece.type, at.rot)
    for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) clear(at.x + dx, at.z + dz)
    const b = makeBuilding(s, piece.type, at.x, at.z, at.rot, piece.type === 'cottage' ? nextInt(rng, 0, 4) : 0)
    if (BUILDINGS[piece.type].home) homes.push(b)
    // Opening stock, so work piles up and the residents are hired within the first minute (starter-town spec).
    if (piece.type === 'sawmill') b.logsIn = STARTER_STOCK.sawmillLogs
    if (piece.type === 'marketStall') addItem(b.storage, 'plank', STARTER_STOCK.stallPlanks)
  }
  s.navVersion++
  for (const home of homes) {
    const capacity = BUILDINGS[home.type].home?.residents ?? 0
    while (home.homeOf.length < capacity) spawnResident(s, home, quiet, { at: 'home' })
  }
  // The build menu has everything the town already has, plus what a first sawmill, sale and cottage unlock.
  const unlock = new Set<BuildingType>(pl.layout.pieces.map((piece) => piece.type))
  for (const [type, def] of Object.entries(BUILDINGS) as [BuildingType, (typeof BUILDINGS)[BuildingType]][]) {
    if (def.unlock === 'firstSawmill' || def.unlock === 'firstSale' || def.unlock === 'firstCottage') unlock.add(type)
  }
  for (const type of unlock) if (!s.unlockedBuildings.includes(type)) s.unlockedBuildings.push(type)
  skipStarterGoals(s)
  return true
}

// A town that asked for a starter town but had no room says so on its first tick.
system(1, (s, ctx) => {
  if (!s.town.starterMissing) return
  delete s.town.starterMissing
  ctx.emit({ type: 'notice', playerId: null, text: NO_ROOM_NOTICE })
})
