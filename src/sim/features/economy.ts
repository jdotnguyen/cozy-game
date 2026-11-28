// Coins, the market stall and the request board (economy and request-board specs).
import { on } from '../commands'
import { staffOnDuty } from '../duty'
import { stat } from '../hooks'
import { countItem, removeItem } from '../inventory'
import { nextInt, pick } from '../rng'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { ITEMS, TUNING } from '../tuning'
import type { BuildingEntity, GameState, ItemKind, Player, Request } from '../types'
import { distanceToEntity } from '../world'
import { onInteractBuilding, startActing } from './interact'
import { PANEL_REACH } from './storage'

export function priceOf(item: ItemKind): number | null {
  return ITEMS[item].price
}

/** Pay coins into the town's single balance. */
export function earn(s: GameState, amount: number, x: number, z: number, ctx: SimContext): void {
  if (amount <= 0) return
  s.coins += amount
  stat(s, 'coinsEarned', amount)
  ctx.emit({ type: 'coins', amount, x, z })
}

/** Sell `qty` of `item` at a stall instantly. The coins count as the stall's takings. */
export function sellAt(s: GameState, stall: BuildingEntity, item: ItemKind, qty: number, ctx: SimContext): number {
  const price = priceOf(item)
  if (price === null || qty <= 0) return 0
  const coins = price * qty
  earn(s, coins, stall.x + stall.w / 2, stall.z + stall.d / 2, ctx)
  stall.today += coins
  stat(s, `sold:${item}`, qty)
  stat(s, 'earned:sales', coins)
  return coins
}

/** What E sells: the highlighted slot, or else the item most recently picked up (economy spec). */
export function itemToSell(p: Player): ItemKind | null {
  const active = p.backpack[p.activeSlot]
  if (active && priceOf(active.item) !== null) return active.item
  if ((!active || priceOf(active.item) === null) && p.carried && priceOf(p.carried) !== null && countItem(p.backpack, p.carried) > 0) return p.carried
  return null
}

onInteractBuilding('marketStall', (s, p, b, ctx) => {
  const item = itemToSell(p)
  if (!item) return 'Pick something to sell with 1–8'
  const qty = countItem(p.backpack, item)
  removeItem(p.backpack, item, qty)
  sellAt(s, b, item, qty, ctx)
  if (p.carried === item) p.carried = p.backpack.find(Boolean)?.item ?? null
  startActing(p, 6)
})

/** A stall with its keeper on duty sells its ticked stock, one stack per action (economy spec). */
system(55, (s, ctx) => {
  if (s.tick % TUNING.workerActionTicks !== 0) return
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || e.type !== 'marketStall') continue
    const keeper = staffOnDuty(s, e)[0]
    if (!keeper) continue
    const i = e.storage.findIndex((st) => st && e.sells.includes(st.item) && priceOf(st.item) !== null)
    const st = i >= 0 ? e.storage[i] : null
    if (!st) continue
    e.storage[i] = null
    sellAt(s, e, st.item, st.qty, ctx)
    keeper.actionsToday++
    keeper.acting = 6
  }
})

on('setStallItems', (s, cmd) => {
  const b = s.entities[cmd.stallId]
  if (!b || b.kind !== 'building' || b.type !== 'marketStall') return 'That is not a market stall'
  if (!Array.isArray(cmd.items) || cmd.items.some((item) => !(item in ITEMS) || priceOf(item) === null)) return 'The stall can only sell sellable goods'
  b.sells = [...new Set(cmd.items)]
})

// ---------------------------------------------------------------------------------------------
// Request board

const REQUEST_ITEMS = ['bench', 'birdhouse', 'fence'] as const

export function makeRequest(s: GameState): Request {
  const item = pick(s.rng, REQUEST_ITEMS)
  const qty = nextInt(s.rng, 1, 3)
  const reward = Math.ceil((priceOf(item) ?? 0) * qty * TUNING.requestRewardMultiplier)
  return { id: s.nextRequestId++, item, qty, reward }
}

// Boards fill up to 3 requests; each fulfilled request is replaced after a delay. Requests never expire.
system(60, (s) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || e.type !== 'requestBoard') continue
    if (e.requests.length >= TUNING.maxRequests) continue
    if (e.requestRefill > 0) {
      e.requestRefill--
      continue
    }
    // A new board fills straight away; after a fulfilment the refill timer delays the replacement.
    e.requests.push(makeRequest(s))
  }
})

onInteractBuilding('requestBoard', (_s, p, b, ctx) => {
  ctx.emit({ type: 'openPanel', playerId: p.id, targetId: b.id })
})

on('fulfilRequest', (s, cmd, ctx, p) => {
  const b = s.entities[cmd.boardId]
  if (!b || b.kind !== 'building' || b.type !== 'requestBoard') return 'That is not a request board'
  if (distanceToEntity(b, p.x, p.z) > PANEL_REACH) return 'Too far away'
  const r = b.requests.find((q) => q.id === cmd.requestId)
  if (!r) return 'That request is already done'
  const have = countItem(p.backpack, r.item)
  if (have < r.qty) return `Needs ${r.qty} ${ITEMS[r.item].name.toLowerCase()}${r.qty > 1 ? 's' : ''} (you have ${have})`
  removeItem(p.backpack, r.item, r.qty)
  b.requests = b.requests.filter((q) => q.id !== r.id)
  b.requestRefill = TUNING.requestRefillTicks
  earn(s, r.reward, b.x + 0.5, b.z + 0.5, ctx)
  stat(s, 'requestsFulfilled')
  ctx.emit({ type: 'requestFulfilled', reward: r.reward })
})
