import { TUNING } from './tuning'
import type { ItemKind, Slots } from './types'

export function emptySlots(n: number): Slots {
  return Array.from({ length: n }, () => null)
}

export function countItem(slots: Slots, item: ItemKind): number {
  let n = 0
  for (const s of slots) if (s && s.item === item) n += s.qty
  return n
}

/** How many of `item` fit into `slots`. */
export function spaceFor(slots: Slots, item: ItemKind, stack = TUNING.stackSize): number {
  let n = 0
  for (const s of slots) {
    if (!s) n += stack
    else if (s.item === item) n += stack - s.qty
  }
  return n
}

/** Adds up to `qty`, topping up existing stacks first. Returns how many were added. */
export function addItem(slots: Slots, item: ItemKind, qty: number, stack = TUNING.stackSize): number {
  let left = qty
  for (const s of slots) {
    if (left <= 0) break
    if (s && s.item === item && s.qty < stack) {
      const add = Math.min(stack - s.qty, left)
      s.qty += add
      left -= add
    }
  }
  for (let i = 0; i < slots.length && left > 0; i++) {
    if (!slots[i]) {
      const add = Math.min(stack, left)
      slots[i] = { item, qty: add }
      left -= add
    }
  }
  return qty - left
}

/** Removes up to `qty`, emptying slots that reach zero. Returns how many were removed. */
export function removeItem(slots: Slots, item: ItemKind, qty: number): number {
  let left = qty
  for (let i = slots.length - 1; i >= 0 && left > 0; i--) {
    const s = slots[i]
    if (s && s.item === item) {
      const take = Math.min(s.qty, left)
      s.qty -= take
      left -= take
      if (s.qty === 0) slots[i] = null
    }
  }
  return qty - left
}

export function itemKinds(slots: Slots): ItemKind[] {
  const out: ItemKind[] = []
  for (const s of slots) if (s && !out.includes(s.item)) out.push(s.item)
  return out
}

export function isEmpty(slots: Slots): boolean {
  return slots.every((s) => !s)
}
