// Build mode in the sim: blueprints built from delivered materials, decorations placed from the
// backpack, cancel refunds, the move tool, painting paths and flowerbeds, and build-menu unlocks
// (building spec).
import { BUILDINGS, rotatedSize } from '../buildings'
import { on } from '../commands'
import { buildingEntity, makeBuilding } from '../construct'
import { decorDef } from '../decor'
import { stat } from '../hooks'
import { addItem, countItem, removeItem, spaceFor } from '../inventory'
import { nextInt } from '../rng'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { TUNING } from '../tuning'
import {
  Floor, Terrain,
  type BlueprintEntity, type BuildingEntity, type BuildingType, type DecorId, type Entity, type GameState, type ItemKind, type Player, type Rotation,
} from '../types'
import { addEntity, inBounds, isOwned, newId, presentPlayers, tileIndex, tileXZ } from '../world'
import { buildingUnlockLabel, isRewardBuildingUnlocked } from '../tiers'
import { onInteract, startActing } from './interact'
import { dropPile } from './items'

const isRot = (r: number): r is Rotation => r === 0 || r === 1 || r === 2 || r === 3

/**
 * Whether a building of `type` fits at (x, z) with rotation `rot`. Returns a reason, or null if
 * valid. `ignoreId` lets the move tool ignore the building being moved; `decor` names the piece
 * for decorations. Shared by the build preview.
 */
export function placementProblem(s: GameState, type: BuildingType, x: number, z: number, rot: number, ignoreId?: string, decor?: DecorId): string | null {
  if (!BUILDINGS[type]) return 'Unknown building'
  if (type === 'decor' && !(decor && decorDef(decor))) return 'Unknown decoration'
  if (!isRot(rot)) return 'Invalid rotation'
  const [w, d] = rotatedSize(type, rot, decor)
  for (let dz = 0; dz < d; dz++) {
    for (let dx = 0; dx < w; dx++) {
      const tx = x + dx
      const tz = z + dz
      if (!inBounds(s, tx, tz)) return 'Off the map'
      if (!isOwned(s, tx, tz)) return 'You can only build on land you own'
      const i = tileIndex(s, tx, tz)
      if (s.map.terrain[i] === Terrain.Water) return 'Cannot build on water'
      const occ = s.map.occupant[i]
      if (occ && occ !== ignoreId) return 'Something is in the way'
    }
  }
  // Don't trap characters inside the footprint (flat pieces are walked over, so they can't trap anyone).
  if (decor && decorDef(decor)?.walkable) return null
  const inside = (px: number, pz: number) => px > x - 0.2 && px < x + w + 0.2 && pz > z - 0.2 && pz < z + d + 0.2
  for (const p of presentPlayers(s)) if (inside(p.x, p.z)) return 'Someone is standing there'
  for (const e of Object.values(s.entities)) if (((e.kind === 'resident' && !e.atHome) || e.kind === 'visitor') && inside(e.x, e.z)) return 'Someone is standing there'
  return null
}

/** Move item piles out from under a new footprint so nothing is lost. */
export function shovePiles(s: GameState, x: number, z: number, w: number, d: number): void {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'pile') continue
    if (e.x >= x && e.x < x + w && e.z >= z && e.z < z + d) {
      e.x = x + w + 0.4
      e.z = z + d / 2
    }
  }
}

/** In the build menu: a milestone unlocked it, or, for a reward building, its tier is reached. */
export function isUnlocked(s: GameState, type: BuildingType): boolean {
  if (s.unlockedBuildings.includes(type)) return true
  return BUILDINGS[type].unlock === 'reward' && isRewardBuildingUnlocked(s, type)
}

/** A one-per-town building (shuttle stop, train station) that already stands or is planned. */
export function alreadyHasOne(s: GameState, type: BuildingType): boolean {
  if (!BUILDINGS[type].onePerTown) return false
  return Object.values(s.entities).some((e) => (e.kind === 'building' || e.kind === 'blueprint') && e.type === type)
}

on('placeBlueprint', (s, cmd, ctx, p) => {
  const def = BUILDINGS[cmd.building]
  if (!def) return 'Unknown building'
  if (!isUnlocked(s, cmd.building)) {
    return def.unlock === 'reward' ? `${def.name} unlocks at ${buildingUnlockLabel(cmd.building)}` : `${def.name} is not unlocked yet`
  }
  if (alreadyHasOne(s, cmd.building)) return `The town already has a ${def.name.toLowerCase()}`
  const problem = placementProblem(s, cmd.building, cmd.x, cmd.z, cmd.rot)
  if (problem) return problem
  if (def.decoration && countItem(p.backpack, def.decoration) === 0) return `Craft a ${def.name.toLowerCase()} at the carpentry bench first`
  const [w, d] = rotatedSize(cmd.building, cmd.rot)
  shovePiles(s, cmd.x, cmd.z, w, d)
  if (def.decoration) {
    // Crafted decorations are placed straight from the backpack.
    removeItem(p.backpack, def.decoration, 1)
    makeBuilding(s, cmd.building, cmd.x, cmd.z, cmd.rot)
    stat(s, `placed:${cmd.building}`)
    ctx.emit({ type: 'place', x: cmd.x + w / 2, z: cmd.z + d / 2 })
    return
  }
  const variant = cmd.building === 'cottage' ? nextInt(s.rng, 0, 4) : 0
  addEntity<BlueprintEntity>(s, {
    id: newId(s), kind: 'blueprint', type: cmd.building, x: cmd.x, z: cmd.z, rot: cmd.rot, w, d, variant,
    needed: { ...def.cost }, delivered: {}, constructing: -1,
  })
  stat(s, 'blueprintsPlaced')
  ctx.emit({ type: 'place', x: cmd.x + w / 2, z: cmd.z + d / 2 })
})

export function remainingNeeds(b: BlueprintEntity): Partial<Record<ItemKind, number>> {
  const out: Partial<Record<ItemKind, number>> = {}
  for (const [item, need] of Object.entries(b.needed) as [ItemKind, number][]) {
    const left = need - (b.delivered[item] ?? 0)
    if (left > 0) out[item] = left
  }
  return out
}

/** Deliver whatever the blueprint still needs from a slot list. Returns the number of items delivered. */
export function deliverToBlueprint(b: BlueprintEntity, from: { item: ItemKind; qty: number }[] | Player['backpack']): number {
  let total = 0
  for (const [item, left] of Object.entries(remainingNeeds(b)) as [ItemKind, number][]) {
    const have = countItem(from as Player['backpack'], item)
    const n = Math.min(have, left)
    if (n <= 0) continue
    removeItem(from as Player['backpack'], item, n)
    b.delivered[item] = (b.delivered[item] ?? 0) + n
    total += n
  }
  return total
}

onInteract('blueprint', (s, p, b, ctx) => {
  if (b.constructing >= 0) return
  const needs = remainingNeeds(b)
  if (!Object.keys(needs).some((k) => countItem(p.backpack, k as ItemKind) > 0)) {
    // The blueprint's own label already lists what it needs; just say what to fetch.
    const list = (Object.entries(needs) as [ItemKind, number][]).map(([item, n]) => `${n} ${item}${n === 1 ? '' : 's'}`).join(' and ')
    return `Still needs ${list}`
  }
  const n = deliverToBlueprint(b, p.backpack)
  startActing(p, 6)
  stat(s, 'delivered', n)
  ctx.emit({ type: 'deliver', x: b.x + b.w / 2, z: b.z + b.d / 2 })
  if (p.carried && countItem(p.backpack, p.carried) === 0) p.carried = p.backpack.find(Boolean)?.item ?? null
})

on('cancelBlueprint', (s, cmd, ctx) => {
  const b = s.entities[cmd.id]
  if (!b || b.kind !== 'blueprint') return 'No such blueprint'
  if (b.constructing >= 0) return 'Already being built'
  const cx = b.x + b.w / 2
  const cz = b.z + b.d / 2
  // remove first so the refund piles are not shoved
  delete s.entities[b.id]
  for (let dz = 0; dz < b.d; dz++) for (let dx = 0; dx < b.w; dx++) s.map.occupant[tileIndex(s, b.x + dx, b.z + dz)] = ''
  s.navVersion++
  let k = 0
  for (const [item, qty] of Object.entries(b.delivered) as [ItemKind, number][]) {
    if (qty > 0) dropPile(s, cx + (k++ % 2) * 0.4 - 0.2, cz, item, qty)
  }
  ctx.emit({ type: 'drop', x: cx, z: cz })
})

// Construction: once everything is delivered, a short build animation, then the building works.
system(40, (s, ctx) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'blueprint') continue
    if (e.constructing < 0) {
      if (Object.keys(remainingNeeds(e)).length === 0) e.constructing = BUILDINGS[e.type].buildTicks
      continue
    }
    if (e.constructing > 0) {
      e.constructing--
      continue
    }
    completeBlueprint(s, e, ctx)
  }
})

export function completeBlueprint(s: GameState, b: BlueprintEntity, ctx: SimContext): BuildingEntity {
  // Replace the blueprint with the finished building, keeping its id so references
  // (courier routes, panels) survive completion. The footprint is unchanged.
  const building = buildingEntity(b.id, b.type, b.x, b.z, b.rot, b.variant)
  s.entities[b.id] = building
  s.navVersion++
  stat(s, `built:${b.type}`)
  ctx.emit({ type: 'buildComplete', id: b.id, x: b.x + b.w / 2, z: b.z + b.d / 2 })
  return building
}

on('moveBuilding', (s, cmd, ctx) => {
  const b = s.entities[cmd.id]
  if (!b || b.kind !== 'building') return 'Only finished buildings can be moved'
  const problem = placementProblem(s, b.type, cmd.x, cmd.z, cmd.rot, b.id, b.decor)
  if (problem) return problem
  for (let dz = 0; dz < b.d; dz++) for (let dx = 0; dx < b.w; dx++) s.map.occupant[tileIndex(s, b.x + dx, b.z + dz)] = ''
  const [w, d] = rotatedSize(b.type, cmd.rot, b.decor)
  shovePiles(s, cmd.x, cmd.z, w, d)
  b.x = cmd.x
  b.z = cmd.z
  b.rot = cmd.rot
  b.w = w
  b.d = d
  for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) s.map.occupant[tileIndex(s, b.x + dx, b.z + dz)] = b.id
  s.navVersion++
  ctx.emit({ type: 'place', x: b.x + w / 2, z: b.z + d / 2 })
})

on('pickUpBuilding', (s, cmd, ctx, p) => {
  const b = s.entities[cmd.id]
  if (!b || b.kind !== 'building') return 'Nothing to pick up'
  if (b.type === 'decor') {
    // Decoration pieces were bought with coins: removing one refunds its full price (decorations spec).
    const price = (b.decor ? decorDef(b.decor)?.price : 0) ?? 0
    removeBuildingEntity(s, b)
    s.coins += price
    ctx.emit({ type: 'coins', amount: price, x: b.x + b.w / 2, z: b.z + b.d / 2 })
    return
  }
  const deco = BUILDINGS[b.type].decoration
  if (!deco) return 'Use the move tool for buildings'
  if (spaceFor(p.backpack, deco) === 0) return 'Backpack full'
  addItem(p.backpack, deco, 1)
  removeBuildingEntity(s, b)
  ctx.emit({ type: 'pickup', playerId: p.id, item: deco, qty: 1 })
})

function removeBuildingEntity(s: GameState, b: BuildingEntity): void {
  for (let dz = 0; dz < b.d; dz++) for (let dx = 0; dx < b.w; dx++) {
    const i = tileIndex(s, b.x + dx, b.z + dz)
    if (s.map.occupant[i] === b.id) s.map.occupant[i] = ''
  }
  delete s.entities[b.id]
  s.navVersion++
}

// ---------------------------------------------------------------------------------------------
// Painting paths and flowerbeds.

type FloorKind = 'path' | 'flowerbed' | 'road'

const FLOOR_OF: Record<FloorKind, number> = { path: Floor.Path, flowerbed: Floor.Flowerbed, road: Floor.Road }

function kindOfFloor(f: number): FloorKind | null {
  return f === Floor.Path ? 'path' : f === Floor.Flowerbed ? 'flowerbed' : f === Floor.Road ? 'road' : null
}

/** Paths and the road cost the same (town-square spec: like paths). */
function floorCost(kind: FloorKind): Partial<Record<ItemKind, number>> {
  return kind === 'flowerbed' ? TUNING.flowerbedCost : TUNING.pathCost
}

function paintable(s: GameState, i: number): boolean {
  const [x, z] = tileXZ(s, i)
  if (!inBounds(s, x, z) || !isOwned(s, x, z)) return false
  if (s.map.terrain[i] === Terrain.Water) return false
  const occ = s.map.occupant[i]
  return !occ || isFloorFriendly(s.entities[occ])
}

/** Stumps and saplings can sit next to paths but not on them; nothing may share a tile with a floor. */
function isFloorFriendly(e: Entity | undefined): boolean {
  return !e
}

/** Give a floor tile's materials back to the player (any overflow drops at their feet). */
function refundFloor(s: GameState, p: Player, kind: FloorKind): void {
  for (const [item, n] of Object.entries(floorCost(kind)) as [ItemKind, number][]) {
    const added = addItem(p.backpack, item, n)
    if (added < n) dropPile(s, p.x, p.z, item, n - added)
  }
}

/** Take a floor off a tile, refunding its materials. */
function clearFloor(s: GameState, p: Player, i: number): void {
  const kind = kindOfFloor(s.map.floor[i] as number)
  if (!kind) return
  refundFloor(s, p, kind)
  s.map.floor[i] = Floor.None
  // The painted counts are net: a refunded tile no longer counts toward the paint goals.
  if (kind !== 'road') {
    const key = `painted:${kind}`
    s.notebook.stats[key] = Math.max(0, (s.notebook.stats[key] ?? 0) - 1)
  }
}

export const ROAD_ENTRY_NOTICE = 'The road always starts here'

on('paintFloor', (s, cmd, ctx, p) => {
  let tiles = [...new Set(cmd.tiles)].filter((i) => Number.isInteger(i) && i >= 0 && i < s.map.terrain.length)
  if (tiles.length === 0) return 'Nothing to paint'
  // The road's entry tile on the map edge is fixed (town-square spec).
  if (s.town.roadEntry !== null && tiles.includes(s.town.roadEntry)) {
    tiles = tiles.filter((i) => i !== s.town.roadEntry)
    if (tiles.length === 0) return ROAD_ENTRY_NOTICE
  }
  if (cmd.floor === 'none') {
    const todo = tiles.filter((i) => s.map.floor[i] !== Floor.None && isOwned(s, ...tileXZ(s, i)))
    if (!todo.length) return 'Nothing to remove there'
    for (const i of todo) clearFloor(s, p, i)
    s.navVersion++
    return
  }
  const target = FLOOR_OF[cmd.floor]
  if (target === undefined) return 'Unknown floor'
  const todo = tiles.filter((i) => s.map.floor[i] !== target && paintable(s, i))
  if (todo.length === 0) return 'Nothing to paint there'
  // Check the whole cost up front: all or nothing.
  const cost = floorCost(cmd.floor)
  for (const [item, n] of Object.entries(cost) as [ItemKind, number][]) {
    const need = n * todo.length
    const have = countItem(p.backpack, item)
    if (have < need) return `Not enough ${item}: need ${need}, you have ${have}`
  }
  for (const [item, n] of Object.entries(cost) as [ItemKind, number][]) removeItem(p.backpack, item, n * todo.length)
  for (const i of todo) {
    // Painting over another floor gives its materials back, like the Remove brush.
    clearFloor(s, p, i)
    s.map.floor[i] = target
  }
  stat(s, cmd.floor === 'path' ? 'pathTiles' : cmd.floor === 'road' ? 'roadTiles' : 'flowerbeds', todo.length)
  if (cmd.floor !== 'road') stat(s, `painted:${cmd.floor}`, todo.length)
  s.navVersion++
  const [x, z] = tileXZ(s, todo[0] as number)
  ctx.emit({ type: 'place', x: x + 0.5, z: z + 0.5 })
})

// ---------------------------------------------------------------------------------------------
// Build-menu unlocks.

const UNLOCK_CHECKS: Record<string, (s: GameState) => boolean> = {
  firstSawmill: (s) => (s.notebook.stats['built:sawmill'] ?? 0) > 0,
  // A real sale (stall or keeper), not just any coins: Notebook and request rewards don't count.
  firstSale: (s) => Object.entries(s.notebook.stats).some(([k, v]) => k.startsWith('sold:') && v > 0),
  firstCottage: (s) => (s.notebook.stats['built:cottage'] ?? 0) > 0,
  carpentry: (s) => (s.notebook.stats['built:carpentryBench'] ?? 0) > 0,
}

system(90, (s, ctx) => {
  if (s.tick % 10 !== 0) return
  for (const type of Object.keys(BUILDINGS) as BuildingType[]) {
    if (s.unlockedBuildings.includes(type)) continue
    const check = UNLOCK_CHECKS[BUILDINGS[type].unlock]
    if (check?.(s)) {
      s.unlockedBuildings.push(type)
      ctx.emit({ type: 'notice', playerId: null, text: `New in the build menu: ${BUILDINGS[type].name}` })
    }
  }
})
