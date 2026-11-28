// The town delivery queue (deliveries spec; design.md, Decisions 8-9). Buildings post what they
// need and full outputs ask to be stored; carriers claim the oldest job they can do right now.
// "Nearest" only ever picks where goods come from or go, never which job is next.
import { on } from '../commands'
import { countItem } from '../inventory'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { ITEMS, TICK_HZ, TUNING, VISITOR_MENU } from '../tuning'
import type { BuildingEntity, Delivery, Entity, EntityId, GameState, ItemKind, ResidentEntity } from '../types'
import { distanceToEntity } from '../world'
import { remainingNeeds } from './building'
import { priceOf } from './economy'
import { effectiveSells, heldAt, heldItems, isSource, leftoverAt, roomAt, storages } from './stock'
import { isRecipeWorkplace, recipeInputs } from './recipes'

const newJobId = (s: GameState, prefix: string) => `${prefix}${s.nextJobId++}`

export function findDelivery(s: GameState, id: string | null): Delivery | undefined {
  return id ? s.deliveries.find((d) => d.id === id) : undefined
}

/** Goods already promised to a carrier who hasn't picked them up yet. */
function reserved(s: GameState, srcId: EntityId, item: ItemKind): number {
  let n = 0
  for (const d of s.deliveries) if (d.claim && !d.claim.picked && d.claim.from === srcId && d.item === item) n += d.qty
  return n
}

/** What a source can still hand out of an item. */
export function available(s: GameState, src: BuildingEntity, item: ItemKind): number {
  return Math.max(0, heldAt(src, item) - reserved(s, src.id, item))
}

/** Goods of an item waiting anywhere in town (workplace outputs and storage), optionally not counting one building. */
export function townSupply(s: GameState, item: ItemKind, except?: EntityId): number {
  let n = 0
  for (const e of Object.values(s.entities)) if (isSource(e) && e.id !== except) n += available(s, e, item)
  return n
}

/** What storage buildings hold of an item above the town's keep level (Auto-sell surplus). */
export function storedSurplus(s: GameState, item: ItemKind): number {
  let n = 0
  for (const b of storages(s)) n += countItem(b.storage, item)
  return Math.max(0, n - s.settings.rules.keepLevel)
}

/** What each building needs delivered right now (before counting what is already on its way). */
export function needsOf(s: GameState, e: Entity): [ItemKind, number][] {
  if (e.kind === 'blueprint') return e.constructing < 0 ? (Object.entries(remainingNeeds(e)) as [ItemKind, number][]) : []
  if (e.kind !== 'building' || e.staff.length === 0) return []
  if (e.type === 'sawmill') return [['log', Math.max(0, TUNING.sawmillWantLogs - e.logsIn)]]
  if (isRecipeWorkplace(e)) return recipeInputs(e).map((item) => [item, Math.max(0, TUNING.recipeInputTarget - countItem(e.storage, item))])
  if (e.type === 'marketStall') {
    // A visitor-menu item is asked for only once the town holds some, so a stall ticking bread before
    // there is a bakery doesn't fill the queue with jobs nobody can do (economy spec).
    return effectiveSells(e)
      .filter((item) => priceOf(item) !== null && (!VISITOR_MENU.includes(item) || townSupply(s, item, e.id) > 0))
      .map((item) => {
        const want = TUNING.stallStockTarget - countItem(e.storage, item)
        // Surplus it wasn't ticked for: only what storage holds above the keep level.
        const cap = e.sells.includes(item) ? want : Math.min(want, storedSurplus(s, item))
        return [item, Math.max(0, cap)]
      })
  }
  return []
}

/** Workplace outputs that ask to be stored once they hold `storeAt` (forester's hut logs, sawmill planks). */
function storableOutputs(e: Entity): ItemKind[] {
  if (e.kind !== 'building') return []
  if (e.type === 'foresterHut') return ['log']
  if (e.type === 'sawmill') return ['plank']
  if (e.type === 'marketStall' || isRecipeWorkplace(e)) return heldItems(e).map(([item]) => item)
  return []
}

function post(s: GameState, item: ItemKind, qty: number, from: EntityId | null, to: EntityId | null): void {
  s.deliveries.push({ id: newJobId(s, 'd'), item, qty, from, to, posted: s.tick, claim: null })
}

/** Post, trim and clean up deliveries (once a second). */
export function updateDeliveries(s: GameState): void {
  // Unclaimed jobs whose building is gone are dropped; claimed ones are finished by their carrier.
  s.deliveries = s.deliveries.filter((d) => d.claim || ((d.to === null || !!s.entities[d.to]) && (d.from === null || !!s.entities[d.from])))

  // Needs: post shortfalls in carry-sized jobs, and trim the newest unclaimed when too much is on its way
  // (for example after the player delivered by hand).
  const need = new Map<string, number>()
  for (const e of Object.values(s.entities)) for (const [item, n] of needsOf(s, e)) need.set(`${e.id}|${item}`, n)
  const inbound = new Map<string, number>()
  for (const d of s.deliveries) if (d.to !== null) inbound.set(`${d.to}|${d.item}`, (inbound.get(`${d.to}|${d.item}`) ?? 0) + d.qty)
  for (const [key, inb] of inbound) {
    let excess = inb - (need.get(key) ?? 0)
    for (let i = s.deliveries.length - 1; i >= 0 && excess > 0; i--) {
      const d = s.deliveries[i] as Delivery
      if (d.claim || d.to === null || `${d.to}|${d.item}` !== key) continue
      const cut = Math.min(d.qty, excess)
      d.qty -= cut
      excess -= cut
      if (d.qty <= 0) s.deliveries.splice(i, 1)
    }
  }
  // Stale store jobs: never ask to store more than the source still holds.
  for (const src of Object.values(s.entities)) {
    if (src.kind !== 'building') continue
    for (const item of storableOutputs(src)) {
      let excess = -available(s, src, item)
      for (const d of s.deliveries) if (d.from === src.id && d.item === item && !d.claim) excess += d.qty
      for (let i = s.deliveries.length - 1; i >= 0 && excess > 0; i--) {
        const d = s.deliveries[i] as Delivery
        if (d.claim || d.from !== src.id || d.item !== item) continue
        const cut = Math.min(d.qty, excess)
        d.qty -= cut
        excess -= cut
        if (d.qty <= 0) s.deliveries.splice(i, 1)
      }
    }
  }
  for (const e of Object.values(s.entities)) {
    for (const [item, n] of needsOf(s, e)) {
      let short = n - (inbound.get(`${e.id}|${item}`) ?? 0)
      // Sawmills and stalls top up in worthwhile batches rather than one log at a time.
      if (e.kind === 'building' && short < TUNING.courierCarry / 2) continue
      while (short > 0) {
        const q = Math.min(TUNING.courierCarry, short)
        post(s, item, q, null, e.id)
        short -= q
      }
    }
    // Store jobs for a full output.
    for (const item of storableOutputs(e)) {
      const src = e as BuildingEntity
      let queued = 0
      for (const d of s.deliveries) if (d.item === item && (d.from === src.id || d.claim?.from === src.id) && !d.claim?.picked) queued += d.qty
      let spare = heldAt(src, item) - queued
      // A stall clears out what it stopped selling, and a recipe workplace the inputs of an old recipe.
      const at = src.type === 'marketStall' || (isRecipeWorkplace(src) && leftoverAt(src, item) > 0) ? 1
        : isRecipeWorkplace(src) ? TUNING.recipeStoreAt : TUNING.storeAt
      while (spare >= at) {
        const q = Math.min(TUNING.courierCarry, spare)
        post(s, item, q, src.id, null)
        spare -= q
      }
    }
  }
}

function nearest<T extends Entity>(list: T[], x: number, z: number): T | null {
  let best: T | null = null
  let bd = Infinity
  for (const e of list) {
    const d = distanceToEntity(e, x, z)
    if (d < bd) { bd = d; best = e }
  }
  return best
}

/** Where a job's goods would come from and go, for a carrier at (x, z), or null if it can't be done now. */
export function planFor(s: GameState, d: Delivery, x: number, z: number, onlyFrom?: EntityId): { from: EntityId; to: EntityId } | null {
  if (d.to !== null) {
    const dest = s.entities[d.to]
    if (!dest || roomAt(dest, d.item) <= 0) return null
    const sources = Object.values(s.entities).filter((e): e is BuildingEntity =>
      isSource(e) && e.id !== dest.id && (!onlyFrom || e.id === onlyFrom) && available(s, e, d.item) > 0)
    const src = nearest(sources, x, z)
    return src ? { from: src.id, to: dest.id } : null
  }
  const src = d.from ? s.entities[d.from] : undefined
  if (!src || src.kind !== 'building' || (onlyFrom && src.id !== onlyFrom) || available(s, src, d.item) <= 0) return null
  const dest = nearest(storages(s).filter((b) => b.id !== src.id && roomAt(b, d.item) > 0), x, z)
  return dest ? { from: src.id, to: dest.id } : null
}

/** Why a job can't be done right now (for the jobs board), or null if it can. */
export function deliveryProblem(s: GameState, d: Delivery): string | null {
  if (d.claim) return null
  if (isStuck(s, d)) return "Can't be reached: is something in the way?"
  const name = ITEMS[d.item].name.toLowerCase()
  if (d.to !== null) {
    const dest = s.entities[d.to]
    if (!dest) return 'No longer needed'
    if (roomAt(dest, d.item) <= 0) return 'Destination is full'
    if (!planFor(s, d, 0, 0)) return `No ${name}s to fetch`
    return null
  }
  const src = d.from ? s.entities[d.from] : undefined
  if (!src || src.kind !== 'building' || available(s, src, d.item) <= 0) return 'Nothing left to store'
  if (!planFor(s, d, src.x, src.z)) return 'No storage with room: build a crate'
  return null
}

/** Unclaimed jobs that could be done right now (the couriers' workload). */
export function doableCount(s: GameState): number {
  let n = 0
  for (const d of s.deliveries) if (!d.claim && !isStuck(s, d) && planFor(s, d, 0, 0)) n++
  return n
}

/**
 * Claim the oldest doable job for a carrier. Staff falling back (onlyFrom = their workplace) may
 * only take jobs that have waited for the town's courier fallback delay.
 */
export function claimNext(s: GameState, r: ResidentEntity, onlyFrom?: EntityId): Delivery | null {
  const minAge = onlyFrom ? s.settings.rules.courierFallbackSecs * TICK_HZ : 0
  for (const d of s.deliveries) {
    if (d.claim || isStuck(s, d) || s.tick - d.posted < minAge) continue
    const plan = planFor(s, d, r.x, r.z, onlyFrom)
    if (!plan) continue
    d.claim = { by: r.id, from: plan.from, to: plan.to, picked: false }
    r.deliveryId = d.id
    return d
  }
  return null
}

const STUCK_RETRY_TICKS = 30 * TICK_HZ

function isStuck(s: GameState, d: Delivery): boolean {
  return (d.stuckUntil ?? 0) > s.tick
}

/** The carrier couldn't reach it: let it go, and skip it for a while so newer jobs get done. */
export function releaseUnreachable(s: GameState, r: ResidentEntity): void {
  const d = findDelivery(s, r.deliveryId)
  if (d?.claim?.by === r.id) d.stuckUntil = s.tick + STUCK_RETRY_TICKS
  releaseClaim(s, r)
}

/** Let go of a claimed job; it keeps its place in the queue. Goods in hand stay with the carrier. */
export function releaseClaim(s: GameState, r: ResidentEntity): void {
  const d = findDelivery(s, r.deliveryId)
  if (d?.claim?.by === r.id) d.claim = null
  r.deliveryId = null
}

/** A job was handed over: shrink or finish it. */
export function completeDelivery(s: GameState, d: Delivery, given: number): void {
  d.qty -= given
  if (d.qty <= 0) s.deliveries = s.deliveries.filter((x) => x.id !== d.id)
  else d.claim = null
}

system(22, (s) => {
  if (s.tick % TICK_HZ !== 0) return
  updateDeliveries(s)
})

on('cancelDelivery', (s, cmd, _ctx: SimContext) => {
  const d = findDelivery(s, cmd.deliveryId)
  if (!d) return 'That delivery is already done'
  if (d.claim) {
    const carrier = s.entities[d.claim.by]
    if (carrier?.kind === 'resident') {
      carrier.deliveryId = null
      carrier.task = { t: 'idle', reason: '', wait: 1 } // re-plans: goods in hand go to storage
    }
  }
  s.deliveries = s.deliveries.filter((x) => x.id !== d.id)
})
