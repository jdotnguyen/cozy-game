// Tile-grid helpers shared by commands and systems.
import { BUILDINGS } from './buildings'
import { decorDef } from './decor'
import { hasAbility } from './tiers'
import { TUNING } from './tuning'
import { Floor, Terrain, type Entity, type EntityId, type GameState, type Player } from './types'

export function tileIndex(s: GameState, x: number, z: number): number {
  return z * s.map.w + x
}

export function tileXZ(s: GameState, i: number): [number, number] {
  return [i % s.map.w, Math.floor(i / s.map.w)]
}

export function inBounds(s: GameState, x: number, z: number): boolean {
  return x >= 0 && z >= 0 && x < s.map.w && z < s.map.h
}

export function areaOfTile(s: GameState, x: number, z: number): number {
  const a = s.land.areaSize
  return Math.floor(z / a) * s.land.cols + Math.floor(x / a)
}

export function isOwned(s: GameState, x: number, z: number): boolean {
  return inBounds(s, x, z) && s.land.owned[areaOfTile(s, x, z)] === true
}

export function isWater(s: GameState, x: number, z: number): boolean {
  return !inBounds(s, x, z) || s.map.terrain[tileIndex(s, x, z)] === Terrain.Water
}

export function occupantAt(s: GameState, x: number, z: number): Entity | undefined {
  if (!inBounds(s, x, z)) return undefined
  const id = s.map.occupant[tileIndex(s, x, z)]
  return id ? s.entities[id] : undefined
}

/** Whether an occupant blocks walking. Stumps and saplings do not; trees, rocks and structures do. */
export function blocksWalking(e: Entity | undefined): boolean {
  if (!e) return false
  switch (e.kind) {
    case 'tree':
      return e.stage === 'tree'
    case 'rock':
      return true
    case 'building':
      // Flat decoration pieces (flowers, grass) are walked over, like the Town Square.
      if (e.type === 'decor') return !(e.decor && decorDef(e.decor)?.walkable)
      return BUILDINGS[e.type].solid
    case 'blueprint':
      return true
    default:
      return false
  }
}

export function isWalkable(s: GameState, x: number, z: number): boolean {
  if (!inBounds(s, x, z) || isWater(s, x, z)) return false
  return !blocksWalking(occupantAt(s, x, z))
}

/** Paths and the road are faster ground. */
export function isFastFloor(f: number | undefined): boolean {
  return f === Floor.Path || f === Floor.Road
}

/** Movement speed multiplier for a tile (paths and the road are faster). */
export function tileSpeed(s: GameState, x: number, z: number): number {
  if (!inBounds(s, x, z)) return 1
  if (!isFastFloor(s.map.floor[tileIndex(s, x, z)])) return 1
  return hasAbility(s, 'fasterPaths') ? TUNING.pathSpeedMultiplierUpgraded : TUNING.pathSpeedMultiplier
}

export function newId(s: GameState): EntityId {
  return `e${s.nextId++}`
}

/** Tiles covered by an entity that occupies the grid. */
export function footprintTiles(s: GameState, e: Entity): number[] {
  if (e.kind === 'building' || e.kind === 'blueprint') {
    const out: number[] = []
    for (let dz = 0; dz < e.d; dz++) for (let dx = 0; dx < e.w; dx++) out.push(tileIndex(s, e.x + dx, e.z + dz))
    return out
  }
  if (e.kind === 'tree' || e.kind === 'rock') return [tileIndex(s, e.x, e.z)]
  return []
}

export function addEntity<T extends Entity>(s: GameState, e: T): T {
  s.entities[e.id] = e
  const tiles = footprintTiles(s, e)
  for (const i of tiles) s.map.occupant[i] = e.id
  if (tiles.length) s.navVersion++
  return e
}

export function removeEntity(s: GameState, id: EntityId): void {
  const e = s.entities[id]
  if (!e) return
  const tiles = footprintTiles(s, e)
  for (const i of tiles) if (s.map.occupant[i] === id) s.map.occupant[i] = ''
  if (tiles.length) s.navVersion++
  delete s.entities[id]
}

/** Centre of an entity in world (tile) coordinates. */
export function entityCenter(e: Entity): [number, number] {
  if (e.kind === 'building' || e.kind === 'blueprint') return [e.x + e.w / 2, e.z + e.d / 2]
  if (e.kind === 'tree' || e.kind === 'rock') return [e.x + 0.5, e.z + 0.5]
  return [e.x, e.z]
}

/** Distance from a point to the nearest edge of an entity's footprint (0 if inside). */
export function distanceToEntity(e: Entity, px: number, pz: number): number {
  let minX: number, maxX: number, minZ: number, maxZ: number
  if (e.kind === 'building' || e.kind === 'blueprint') {
    minX = e.x; maxX = e.x + e.w; minZ = e.z; maxZ = e.z + e.d
  } else if (e.kind === 'tree' || e.kind === 'rock') {
    minX = e.x + 0.2; maxX = e.x + 0.8; minZ = e.z + 0.2; maxZ = e.z + 0.8
  } else {
    return Math.hypot(e.x - px, e.z - pz)
  }
  const dx = Math.max(minX - px, 0, px - maxX)
  const dz = Math.max(minZ - pz, 0, pz - maxZ)
  return Math.hypot(dx, dz)
}

export function entitiesOfKind<K extends Entity['kind']>(s: GameState, kind: K): Extract<Entity, { kind: K }>[] {
  const out: Extract<Entity, { kind: K }>[] = []
  for (const e of Object.values(s.entities)) if (e.kind === kind) out.push(e as Extract<Entity, { kind: K }>)
  return out
}

/** The players in the world (not away). Every loop over players that affects the world uses this. */
export function presentPlayers(s: GameState): Player[] {
  return Object.values(s.players).filter((p) => !p.away)
}
