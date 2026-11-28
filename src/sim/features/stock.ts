// What each building holds and accepts, shared by deliveries, workers and the player's E.
import { addItem, countItem, removeItem, spaceFor } from '../inventory'
import { TUNING } from '../tuning'
import type { BuildingEntity, Entity, GameState, ItemKind } from '../types'
import { remainingNeeds } from './building'
import { priceOf } from './economy'
import { feedSawmill } from './production'
import { isStorage } from './storage'

export { isStorage }

/** Buildings goods can be fetched from: workplace outputs, storage, and stock a stall no longer sells. */
export function isSource(e: Entity): e is BuildingEntity {
  return e.kind === 'building' && (isStorage(e) || e.type === 'sawmill' || e.type === 'foresterHut' || e.type === 'marketStall')
}

/** A stall's stock it no longer sells (unticked), which couriers may take away. */
function unsold(src: BuildingEntity, item: ItemKind): number {
  return src.sells.includes(item) ? 0 : countItem(src.storage, item)
}

/** How many of `item` a source holds. */
export function heldAt(src: BuildingEntity, item: ItemKind): number {
  if (src.type === 'sawmill') return item === 'plank' ? src.planksOut : 0
  if (src.type === 'foresterHut') return countItem(src.out, item)
  if (isStorage(src)) return countItem(src.storage, item)
  if (src.type === 'marketStall') return unsold(src, item)
  return 0
}

/** Items a source holds, as [item, qty] in slot order. */
export function heldItems(src: BuildingEntity): [ItemKind, number][] {
  if (src.type === 'sawmill') return src.planksOut > 0 ? [['plank', src.planksOut]] : []
  const slots = src.type === 'foresterHut' ? src.out : isStorage(src) || src.type === 'marketStall' ? src.storage : []
  const out = new Map<ItemKind, number>()
  for (const sl of slots) if (sl && !(src.type === 'marketStall' && src.sells.includes(sl.item))) out.set(sl.item, (out.get(sl.item) ?? 0) + sl.qty)
  return [...out]
}

/** Take up to `qty` of `item` from a source. Returns how many were taken. */
export function takeFrom(src: BuildingEntity, item: ItemKind, qty: number): number {
  if (qty <= 0) return 0
  if (src.type === 'sawmill') {
    if (item !== 'plank') return 0
    const n = Math.min(qty, src.planksOut)
    src.planksOut -= n
    return n
  }
  if (src.type === 'foresterHut') return removeItem(src.out, item, qty)
  if (isStorage(src)) return removeItem(src.storage, item, qty)
  if (src.type === 'marketStall') return removeItem(src.storage, item, Math.min(qty, unsold(src, item)))
  return 0
}

/** How many of `item` a destination will take right now. */
export function roomAt(dest: Entity, item: ItemKind): number {
  if (dest.kind === 'blueprint') return dest.constructing < 0 ? remainingNeeds(dest)[item] ?? 0 : 0
  if (dest.kind !== 'building') return 0
  switch (dest.type) {
    case 'sawmill': return item === 'log' ? TUNING.sawmillInputCap - dest.logsIn : 0
    case 'marketStall': return dest.sells.includes(item) && priceOf(item) !== null ? spaceFor(dest.storage, item) : 0
    case 'foresterHut': return item === 'log' || item === 'sapling' ? spaceFor(dest.out, item) : 0
    case 'crate':
    case 'storageShed':
    case 'warehouse': return spaceFor(dest.storage, item)
    default: return 0
  }
}

/** Hand `qty` of `item` to a destination. Returns how many it accepted. */
export function giveTo(dest: Entity, item: ItemKind, qty: number): number {
  const n = Math.min(qty, roomAt(dest, item))
  if (n <= 0) return 0
  if (dest.kind === 'blueprint') dest.delivered[item] = (dest.delivered[item] ?? 0) + n
  else if (dest.kind === 'building') {
    if (dest.type === 'sawmill') feedSawmill(dest, n)
    else if (dest.type === 'foresterHut') addItem(dest.out, item, n)
    else addItem(dest.storage, item, n)
  }
  return n
}

/** Storage buildings in entity order. */
export function storages(s: GameState): BuildingEntity[] {
  return Object.values(s.entities).filter((e): e is BuildingEntity => e.kind === 'building' && isStorage(e))
}
