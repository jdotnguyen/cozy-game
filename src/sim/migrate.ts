// Upgrading version 1 towns to version 2 (save-game spec; design.md, Decision 15). A pure function
// on the parsed state: nothing the player built, stored or earned is lost.
import { BUILDINGS } from './buildings'
import { emptySlots } from './inventory'
import { defaultRules, emptyProgress, emptyVisitors } from './newgame'
import { layUpgradeRoad, placeSquareNear } from './square'
import { priceOf } from './features/economy'
import { syncProgressQuietly } from './features/progression'
import { scheduleVisitors } from './features/visitors'
import { VISITOR_MENU } from './tuning'
import { Floor, type BuildingEntity, type BuildingType, type GameState, type ItemKind, type PileEntity, type ResidentEntity } from './types'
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

  ;(s as any).formatVersion = 2
  return s
}

function stallSells(b: BuildingEntity): ItemKind[] {
  const items = new Set<ItemKind>(['plank'])
  for (const sl of (b.storage ?? []) as ({ item: ItemKind } | null)[]) if (sl && priceOf(sl.item) !== null) items.add(sl.item)
  return [...items]
}

/**
 * Upgrading version 2 towns to version 3 (save-game spec; design.md, Decision 13): charm is dropped
 * and the town never gains a starter town. Each bar starts at what the town already has; the tiers
 * that reaches are marked rewarded (their sets and abilities unlock) with no gifts and no events,
 * and the level matches. Every unclaimed goal stays.
 */
export function migrateV2(raw: any): GameState {
  const s = raw as GameState & { charm?: number }
  delete s.charm
  s.settings = { ...s.settings, starterTown: false }
  s.progress = emptyProgress()
  ;(s as { formatVersion: number }).formatVersion = 3
  seedProgressStats(s)
  syncProgressQuietly(s)
  return s
}

/**
 * Version 2 towns counted some activity under older names. Seed the counters the bars and goals
 * read, so an upgraded town keeps credit for what it already did.
 */
function seedProgressStats(s: GameState): void {
  const st = s.notebook.stats
  const seed = (key: string, n: number) => {
    if (n > 0 && st[key] === undefined) st[key] = n
  }
  seed('sawn:plank', st.planksMade ?? 0)
  seed('planted:tree', (st.saplingsPlanted ?? 0) + (st.workerSaplingsPlanted ?? 0))
  let sales = 0
  for (const [key, n] of Object.entries(st)) if (key.startsWith('sold:')) sales += (priceOf(key.slice(5) as ItemKind) ?? 0) * n
  seed('earned:sales', sales)
  // The paint goals count tiles on the map (net of removals), which for an old town is what it holds now.
  let paths = 0
  let beds = 0
  for (const f of s.map.floor) {
    if (f === Floor.Path) paths++
    else if (f === Floor.Flowerbed) beds++
  }
  seed('painted:path', paths)
  seed('painted:flowerbed', beds)
}

/**
 * Upgrading version 3 towns to version 4 (save-game spec, Upgrading version 3 towns; visitors-and-chains,
 * Decision 9). Nothing the town has changes. Visitors start fresh, the new town settings take their
 * defaults, every stall ticks the visitor menu, and buildings get an empty recipe. Reward buildings
 * and abilities of tiers already reached come from the best scores, so they are available at once.
 */
export function migrateV3(raw: any): GameState {
  const s = raw as GameState
  ;(s as { formatVersion: number }).formatVersion = 4
  s.visitors = emptyVisitors()
  scheduleVisitors(s)
  s.settings = { ...s.settings, rules: { ...defaultRules(), ...s.settings.rules } }
  for (const e of Object.values(s.entities) as any[]) {
    if (e.kind !== 'building') continue
    e.recipe = BUILDINGS[e.type as BuildingType]?.recipes?.[0] ?? null
    e.autoSells = []
    if (e.type === 'marketStall') for (const item of VISITOR_MENU) if (item !== 'birdhouse' && !e.sells.includes(item)) e.sells.push(item)
  }
  syncProgressQuietly(s)
  return s
}

/**
 * Upgrading version 4 towns to version 5 (save-game spec, Upgrading version 4 towns; online-coop,
 * Migration Plan). Nothing changes but the new player fields: the town's one player is its host,
 * named Mayor, and no one is away.
 */
export function migrateV4(raw: any): GameState {
  const s = raw as GameState
  s.formatVersion = 5
  const ids = Object.keys(s.players)
  s.host = (ids.includes('p1') ? 'p1' : ids[0]) ?? 'p1'
  s.nextGuest = 1
  for (const p of Object.values(s.players) as any[]) {
    p.name = typeof p.name === 'string' && p.name ? p.name : 'Mayor'
    p.away = false
    p.key = null
  }
  return s
}
