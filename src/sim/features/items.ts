// Item piles on the ground: picking up, dropping stacks, full-backpack handling (inventory spec).
import { on } from '../commands'
import { stat } from '../hooks'
import { addItem } from '../inventory'
import type { SimContext } from '../sim'
import type { GameState, ItemKind, PileEntity } from '../types'
import { newId } from '../world'
import { onInteract, startActing } from './interact'

/** Drop items as a pile at (x, z), merging into a nearby pile of the same item. Returns the pile. */
export function dropPile(s: GameState, x: number, z: number, item: ItemKind, qty: number): PileEntity | null {
  if (qty <= 0) return null
  for (const e of Object.values(s.entities)) {
    if (e.kind === 'pile' && e.item === item && Math.hypot(e.x - x, e.z - z) < 0.6) {
      e.qty += qty
      return e
    }
  }
  const pile: PileEntity = { id: newId(s), kind: 'pile', x, z, item, qty }
  s.entities[pile.id] = pile
  return pile
}

/** Pick up as much of a pile as fits. Emits a gentle notice if nothing fits. */
export function pickUpPile(s: GameState, playerId: string, pile: PileEntity, ctx: SimContext): number {
  const p = s.players[playerId]
  if (!p) return 0
  const added = addItem(p.backpack, pile.item, pile.qty)
  if (added === 0) {
    ctx.emit({ type: 'notice', playerId, text: 'Backpack full' })
    return 0
  }
  pile.qty -= added
  if (pile.qty <= 0) delete s.entities[pile.id]
  p.carried = pile.item
  stat(s, `picked:${pile.item}`, added)
  ctx.emit({ type: 'pickup', playerId, item: pile.item, qty: added })
  return added
}

onInteract('pile', (s, p, pile, ctx) => {
  if (pickUpPile(s, p.id, pile, ctx) > 0) startActing(p, 6)
})

on('dropStack', (s, cmd, ctx, p) => {
  const slot = p.backpack[cmd.slot]
  if (!Number.isInteger(cmd.slot) || cmd.slot < 0 || cmd.slot >= p.backpack.length) return 'No such backpack slot'
  if (!slot) return 'That slot is empty'
  const x = p.x + Math.sin(p.facing) * 0.6
  const z = p.z + Math.cos(p.facing) * 0.6
  const pile = dropPile(s, x, z, slot.item, slot.qty)
  if (pile) pile.droppedBy = p.id // walking on must not pick it straight back up (auto pick-up)
  p.backpack[cmd.slot] = null
  if (p.carried === slot.item && !p.backpack.some((b) => b?.item === slot.item)) p.carried = p.backpack.find(Boolean)?.item ?? null
  ctx.emit({ type: 'drop', x, z })
})
