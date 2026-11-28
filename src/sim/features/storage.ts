// Storage crates and sheds: deposit and withdraw (inventory spec).
import { on } from '../commands'
import { addItem, countItem, removeItem, spaceFor } from '../inventory'
import type { SimContext } from '../sim'
import { TUNING } from '../tuning'
import type { BuildingEntity, GameState, ItemKind, Player } from '../types'
import { distanceToEntity } from '../world'
import { onInteractBuilding, startActing } from './interact'

/** Panels can be used from a little further than E reach. */
export const PANEL_REACH = TUNING.interactReach + 1.5

export function isStorage(b: BuildingEntity): boolean {
  return b.type === 'crate' || b.type === 'storageShed' || b.type === 'warehouse'
}

/** Move up to qty of item between a player's backpack and a storage building. Returns moved count. */
export function transfer(p: Player, b: BuildingEntity, item: ItemKind, qty: number, dir: 'in' | 'out'): number {
  const [from, to] = dir === 'in' ? [p.backpack, b.storage] : [b.storage, p.backpack]
  const n = Math.min(qty, countItem(from, item), spaceFor(to, item))
  if (n <= 0) return 0
  removeItem(from, item, n)
  addItem(to, item, n)
  if (dir === 'out') p.carried = item
  return n
}

on('storageTransfer', (s, cmd, _ctx, p) => {
  const b = s.entities[cmd.id]
  if (!b || b.kind !== 'building' || !isStorage(b)) return 'That is not storage'
  if (distanceToEntity(b, p.x, p.z) > PANEL_REACH) return 'Too far away'
  if (!Number.isInteger(cmd.qty) || cmd.qty <= 0) return 'Nothing to move'
  const [from, to] = cmd.dir === 'in' ? [p.backpack, b.storage] : [b.storage, p.backpack]
  if (countItem(from, cmd.item) === 0) return cmd.dir === 'in' ? 'You have none of that' : 'The crate has none of that'
  if (spaceFor(to, cmd.item) === 0) return cmd.dir === 'in' ? 'The crate is full' : 'Backpack full'
  transfer(p, b, cmd.item, cmd.qty, cmd.dir)
})

function depositAtStorage(s: GameState, p: Player, b: BuildingEntity, ctx: SimContext) {
  // E deposits the active slot (or whatever you were last carrying); with empty hands it opens the panel.
  const active = p.backpack[p.activeSlot]
  const item = active?.item ?? (p.carried && countItem(p.backpack, p.carried) > 0 ? p.carried : null)
  if (!item) {
    ctx.emit({ type: 'openPanel', playerId: p.id, targetId: b.id })
    return
  }
  if (spaceFor(b.storage, item) === 0) return 'The crate is full'
  transfer(p, b, item, countItem(p.backpack, item), 'in')
  startActing(p, 5)
  ctx.emit({ type: 'deliver', x: b.x + b.w / 2, z: b.z + b.d / 2 })
  if (countItem(p.backpack, item) === 0 && p.carried === item) p.carried = p.backpack.find(Boolean)?.item ?? null
  void s
}

onInteractBuilding('crate', depositAtStorage)
onInteractBuilding('storageShed', depositAtStorage)
onInteractBuilding('warehouse', depositAtStorage)
