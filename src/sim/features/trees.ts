// Forestry: chopping, stumps regrowing through a sapling stage, planting saplings; and mining
// rock outcrops for stone (wood-production spec).
import { demonstrate, stat } from '../hooks'
import { removeItem } from '../inventory'
import { chance } from '../rng'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { TUNING } from '../tuning'
import { Floor, Terrain, type GameState, type Player, type TreeEntity } from '../types'
import { addEntity, inBounds, newId, tileIndex } from '../world'
import { onInteract, onInteractNothing, startActing } from './interact'
import { dropPile } from './items'

/** One chop on a tree (by the player or a worker). Returns true when the tree falls. */
export function chopTree(s: GameState, t: TreeEntity, ctx: SimContext, fromX: number, fromZ: number): boolean {
  if (t.stage !== 'tree') return false
  t.hp--
  ctx.emit({ type: 'chop', x: t.x + 0.5, z: t.z + 0.5 })
  if (t.hp > 0) return false
  // Fell: stump with a regrowth timer, logs (and sometimes a sapling) dropped toward the chopper.
  t.stage = 'stump'
  t.grow = TUNING.stumpRegrowTicks
  t.growTotal = TUNING.stumpRegrowTicks
  t.planted = false
  s.navVersion++ // stumps don't block walking
  const dx = fromX - (t.x + 0.5)
  const dz = fromZ - (t.z + 0.5)
  const len = Math.hypot(dx, dz) || 1
  const px = t.x + 0.5 + (dx / len) * 0.75
  const pz = t.z + 0.5 + (dz / len) * 0.75
  dropPile(s, px, pz, 'log', TUNING.logsPerTree)
  if (chance(s.rng, TUNING.saplingDropChance)) dropPile(s, px + 0.25, pz - 0.2, 'sapling', 1)
  ctx.emit({ type: 'treeFelled', x: t.x + 0.5, z: t.z + 0.5 })
  return true
}

onInteract(
  'tree',
  (s, p, t, ctx) => {
    startActing(p, 7)
    if (chopTree(s, t, ctx, p.x, p.z)) {
      stat(s, 'treesFelled')
      demonstrate(s, 'chopper', t.x + 0.5, t.z + 0.5, ctx)
    }
  },
  (_s, _p, t) => t.stage === 'tree',
)

onInteract('rock', (s, p, r, ctx) => {
  startActing(p, 7)
  r.hits++
  ctx.emit({ type: 'mine', x: r.x + 0.5, z: r.z + 0.5 })
  if (r.hits % TUNING.hitsPerStone === 0) {
    const dx = p.x - (r.x + 0.5)
    const dz = p.z - (r.z + 0.5)
    const len = Math.hypot(dx, dz) || 1
    dropPile(s, r.x + 0.5 + (dx / len) * 0.75, r.z + 0.5 + (dz / len) * 0.75, 'stone', 1)
    stat(s, 'stoneMined')
  }
})

/** Whether a sapling may be planted on this tile: free grass or meadow, no floor, not water. */
export function canPlantAt(s: GameState, x: number, z: number): boolean {
  if (!inBounds(s, x, z)) return false
  const i = tileIndex(s, x, z)
  const t = s.map.terrain[i]
  return (t === Terrain.Grass || t === Terrain.Meadow) && !s.map.occupant[i] && s.map.floor[i] === Floor.None
}

export function plantSapling(s: GameState, x: number, z: number): TreeEntity {
  return addEntity<TreeEntity>(s, {
    id: newId(s), kind: 'tree', x, z, stage: 'sapling', hp: TUNING.chopsPerTree,
    grow: TUNING.plantedSaplingGrowTicks, growTotal: TUNING.plantedSaplingGrowTicks, planted: true, variant: 0,
  })
}

/** The tile in front of the player. */
export function tileInFront(p: Player): [number, number] {
  return [Math.floor(p.x + Math.sin(p.facing) * 0.9), Math.floor(p.z + Math.cos(p.facing) * 0.9)]
}

// E with a sapling selected and nothing in reach plants it in front of you.
onInteractNothing((s, p, ctx) => {
  const slot = p.backpack[p.activeSlot]
  if (slot?.item !== 'sapling') return 'none'
  const [x, z] = tileInFront(p)
  if (!canPlantAt(s, x, z)) return 'Saplings need a free patch of grass'
  removeItem(p.backpack, 'sapling', 1)
  plantSapling(s, x, z)
  startActing(p, 7)
  stat(s, 'saplingsPlanted')
  demonstrate(s, 'planter', x + 0.5, z + 0.5, ctx)
})

/** Does any player's or resident's footprint overlap tile (x, z)? */
export function someoneOnTile(s: GameState, x: number, z: number): boolean {
  const r = TUNING.playerRadius
  const overlaps = (px: number, pz: number) => px + r > x && px - r < x + 1 && pz + r > z && pz - r < z + 1
  for (const p of Object.values(s.players)) if (overlaps(p.x, p.z)) return true
  for (const e of Object.values(s.entities)) if (e.kind === 'resident' && overlaps(e.x, e.z)) return true
  return false
}

// Growth: stumps regrow (showing a sapling stage part-way), planted saplings mature.
system(30, (s) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'tree' || e.stage === 'tree') continue
    if (e.grow > 0) e.grow--
    if (e.stage === 'stump' && e.grow <= e.growTotal * (1 - TUNING.stumpSaplingStageAt)) e.stage = 'sapling'
    // A grown tree blocks its tile, so it waits until nobody is standing on it (or they'd be stuck).
    if (e.grow <= 0 && !someoneOnTile(s, e.x, e.z)) {
      e.stage = 'tree'
      e.hp = TUNING.chopsPerTree
      e.growTotal = 0
      s.navVersion++
    }
  }
})
