// Upgrading version 1 towns to version 2 (save-game spec; design.md, Decision 15). A pure function
// on the parsed state: nothing the player built, stored or earned is lost.
import { BUILDINGS } from './buildings'
import { emptySlots } from './inventory'
import { defaultRules } from './newgame'
import { layUpgradeRoad, placeSquareNear } from './square'
import { priceOf } from './features/economy'
import type { BuildingEntity, BuildingType, GameState, ItemKind, PileEntity, ResidentEntity } from './types'
import { isOwned } from './world'

/* eslint-disable @typescript-eslint/no-explicit-any -- the input is the old, untyped shape */

export function migrateV1(raw: any): GameState {
  const s = raw as GameState & { unlockedJobs?: unknown }
  const tick = Number(s.tick) || 0
  const piles: PileEntity[] = []

  for (const e of Object.values(s.entities) as any[]) {
    if (e.kind === 'resident') {
      // Anything a worker was carrying is put down where they stand.
      if (e.carrying && e.carrying.qty > 0) {
        piles.push({ id: '', kind: 'pile', x: e.x, z: e.z, item: e.carrying.item as ItemKind, qty: e.carrying.qty })
      }
      delete e.job
      delete e.offer
      delete e.demos
      const r = e as ResidentEntity
      r.carrying = null
      r.workplaceId = null
      r.pinned = false
      r.hiredAt = 0
      r.joblessSince = tick
      r.deliveryId = null
      r.atHome = false
      r.task = { t: 'idle', reason: '', wait: 1 }
    } else if (e.kind === 'building') {
      const b = e as BuildingEntity
      const residentId = e.residentId as string | null | undefined
      delete e.residentId
      delete e.keeperId
      b.homeOf = residentId ? [residentId] : []
      b.staff = []
      b.staffLimit = BUILDINGS[b.type]?.workplace?.slots ?? 0
      b.workload = 0
      b.out = emptySlots(0)
      // A stall keeps selling everything it already holds (v1 keepers sold any stock), plus planks.
      b.sells = b.type === 'marketStall' ? stallSells(b) : []
      b.today = 0
      b.yesterday = 0
    }
  }
  for (const p of piles) {
    p.id = `e${s.nextId++}`
    s.entities[p.id] = p
  }

  delete s.unlockedJobs
  s.vacancies = []
  s.deliveries = []
  s.nextJobId = 1
  s.town = { squareId: null, roadEntry: null }
  s.settings = { ...s.settings, rules: { ...defaultRules(), ...(s.settings as any).rules } }
  if (s.settings.everythingUnlocked) {
    for (const [type, def] of Object.entries(BUILDINGS) as [BuildingType, (typeof BUILDINGS)[BuildingType]][]) {
      if (def.unlock !== 'never' && !s.unlockedBuildings.includes(type)) s.unlockedBuildings.push(type)
    }
  }

  // A Town Square on free owned land near the start, and a road over free tiles only.
  const square = placeSquareNear(s, (x, z) => isOwned(s, x, z))
  if (square) layUpgradeRoad(s, square)

  s.formatVersion = 2
  return s
}

function stallSells(b: BuildingEntity): ItemKind[] {
  const items = new Set<ItemKind>(['plank'])
  for (const sl of (b.storage ?? []) as ({ item: ItemKind } | null)[]) if (sl && priceOf(sl.item) !== null) items.add(sl.item)
  return [...items]
}
