// The six town bars, their tiers and rewards, and tier-gated abilities (town-progression spec;
// design.md, Decisions 1-3). Each second the bars' *current* values are recomputed from what the
// town has and has done; the saved *best* only ever rises, and tiers come from *best*.
import { BUILDINGS } from '../buildings'
import { decorDef } from '../decor'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { barTier, overflowTiers, TIERS, tierOf, type TierDef } from '../tiers'
import { TICK_HZ } from '../tuning'
import { BARS, Floor, type Bar, type BuildingEntity, type BuildingType, type GameState } from '../types'
import { earn } from './economy'

// Tiers, the rewards registry and unlock checks live in ../tiers (no feature imports).
export * from '../tiers'

export type BarValues = Partial<Record<Bar, number>>

// ---------------------------------------------------------------------------------------------
// Bar sources (design.md, Decision 1). One table each, so later changes fill rows, not code paths.

/** What each finished building adds while it stands. Decoration pieces ('decor') use DECOR instead. */
export const BUILDING_BARS: Record<Exclude<BuildingType, 'decor'>, BarValues> = {
  cottage: { comfort: 6 },
  townhouse: { comfort: 14 },
  lamp: { comfort: 1, tourism: 1 },
  bench: { comfort: 2, culture: 1 },
  birdhouse: { nature: 5, culture: 1 },
  fence: { comfort: 1 },
  sawmill: { industry: 8 },
  foresterHut: { nature: 4, industry: 4 },
  marketStall: { commerce: 8 },
  courierPost: { commerce: 3, industry: 4 },
  crate: { industry: 1 },
  storageShed: { industry: 4 },
  carpentryBench: { industry: 2, culture: 6 },
  requestBoard: { commerce: 1, culture: 4 },
  townSquare: { tourism: 5 },
  wheatField: { nature: 3, industry: 3 },
  bakery: { commerce: 6, industry: 2 },
  orchard: { nature: 8 },
  craftWorkshop: { culture: 8, industry: 4 },
  familyHouse: { comfort: 20 },
  warehouse: { industry: 10 },
  shuttleStop: { tourism: 15 },
  trainStation: { tourism: 30 },
}

/** Each resident with a home, and each with a workplace. */
export const RESIDENT_BARS = { housed: { comfort: 2 } as BarValues, working: { industry: 2 } as BarValues }

/** Each floor tile. The road counts only its first `cap` tiles. */
export const FLOOR_BARS: Record<'path' | 'flowerbed' | 'road', { bars: BarValues; cap?: number }> = {
  path: { bars: { comfort: 0.2 } },
  flowerbed: { bars: { comfort: 1, nature: 3 } },
  road: { bars: { tourism: 0.5 }, cap: 20 },
}

/** Each decoration (crafted or a set piece) within this many tiles of the Town Square adds to Tourism. */
export const SQUARE_DECOR_RADIUS = 3
export const SQUARE_DECOR_BARS: BarValues = { tourism: 1 }

/** Cumulative activity: `value` per `per` of a Notebook counter that only grows. */
export const ACTIVITY_BARS: { stat: string; per: number; bar: Bar; value: number }[] = [
  { stat: 'earned:sales', per: 5, bar: 'commerce', value: 1 },
  { stat: 'sawn:plank', per: 10, bar: 'industry', value: 1 },
  { stat: 'planted:tree', per: 1, bar: 'nature', value: 0.5 },
  // Visitors are Tourism's main source; one who buys something counts again (visitors-and-chains, Decision 8).
  { stat: 'visitors', per: 1, bar: 'tourism', value: 1 },
  { stat: 'visitorsServed', per: 1, bar: 'tourism', value: 1 },
  { stat: 'crafted', per: 1, bar: 'culture', value: 4 },
  { stat: 'requestsFulfilled', per: 1, bar: 'culture', value: 6 },
]

/** Each land area bought. */
export const LAND_BARS: BarValues = { commerce: 10 }

// ---------------------------------------------------------------------------------------------
// Computing the bars.

const zeroBars = (): Record<Bar, number> => Object.fromEntries(BARS.map((b) => [b, 0])) as Record<Bar, number>

function add(out: Record<Bar, number>, v: BarValues, times = 1): void {
  for (const [bar, n] of Object.entries(v) as [Bar, number][]) out[bar] += n * times
}

/** Floor tile counts change only with the nav grid (painting bumps navVersion), so they are cached. */
const floorCache = new WeakMap<GameState, { nav: number; counts: Record<'path' | 'flowerbed' | 'road', number> }>()

export function floorCounts(s: GameState): Record<'path' | 'flowerbed' | 'road', number> {
  const hit = floorCache.get(s)
  if (hit && hit.nav === s.navVersion) return hit.counts
  const counts = { path: 0, flowerbed: 0, road: 0 }
  for (const f of s.map.floor) {
    if (f === Floor.Path) counts.path++
    else if (f === Floor.Flowerbed) counts.flowerbed++
    else if (f === Floor.Road) counts.road++
  }
  floorCache.set(s, { nav: s.navVersion, counts })
  return counts
}

/** Is a building a decoration: a crafted one (bench, birdhouse, fence) or a set piece? */
export function isDecoration(b: BuildingEntity): boolean {
  return b.type === 'decor' || !!BUILDINGS[b.type].decoration
}

/** Tiles between two footprints (0 when they touch or overlap). */
function gap(a: { x: number; z: number; w: number; d: number }, b: { x: number; z: number; w: number; d: number }): number {
  const dx = Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w))
  const dz = Math.max(0, a.z - (b.z + b.d), b.z - (a.z + a.d))
  return Math.max(dx, dz)
}

export function nearSquare(s: GameState, b: BuildingEntity): boolean {
  const sq = s.town.squareId ? s.entities[s.town.squareId] : undefined
  return !!sq && sq.kind === 'building' && gap(b, sq) <= SQUARE_DECOR_RADIUS
}

/** What each bar is worth right now: structures present, cumulative activity and goal boosts. */
export function currentBars(s: GameState): Record<Bar, number> {
  const out = zeroBars()
  for (const e of Object.values(s.entities)) {
    if (e.kind === 'building') {
      if (e.type === 'decor') {
        const def = e.decor ? decorDef(e.decor) : undefined
        if (def) add(out, def.bars)
      } else {
        add(out, BUILDING_BARS[e.type])
      }
      if (isDecoration(e) && nearSquare(s, e)) add(out, SQUARE_DECOR_BARS)
    } else if (e.kind === 'resident') {
      if (e.homeId && s.entities[e.homeId]) add(out, RESIDENT_BARS.housed)
      if (e.workplaceId) add(out, RESIDENT_BARS.working)
    }
  }
  const floors = floorCounts(s)
  for (const kind of ['path', 'flowerbed', 'road'] as const) {
    const { bars, cap } = FLOOR_BARS[kind]
    add(out, bars, cap === undefined ? floors[kind] : Math.min(cap, floors[kind]))
  }
  for (const a of ACTIVITY_BARS) out[a.bar] += Math.floor((s.notebook.stats[a.stat] ?? 0) / a.per) * a.value
  add(out, LAND_BARS, s.land.purchases)
  for (const bar of BARS) out[bar] += s.progress.bonus[bar] ?? 0
  return out
}

/** Raise each bar's best to its current value. Returns the current values. */
export function updateBest(s: GameState): Record<Bar, number> {
  const cur = currentBars(s)
  for (const bar of BARS) if (cur[bar] > s.progress.best[bar]) s.progress.best[bar] = cur[bar]
  return cur
}

// ---------------------------------------------------------------------------------------------
// Rewarding tiers once (design.md, Decision 3).

/** Where gifts are paid (for the coin effect): the Town Square, or the spawn point. */
function giftSpot(s: GameState): [number, number] {
  const sq = s.town.squareId ? s.entities[s.town.squareId] : undefined
  return sq && sq.kind === 'building' ? [sq.x + sq.w / 2, sq.z + sq.d / 2] : [s.map.spawnX + 0.5, s.map.spawnZ + 0.5]
}

/** Give each newly reached tier its gift and card, once: `rewarded` advances to the reached tier. */
export function rewardTiers(s: GameState, ctx: SimContext): void {
  for (const bar of BARS) {
    const reached = barTier(s, bar)
    while (s.progress.rewarded[bar] < reached) {
      const tier = ++s.progress.rewarded[bar]
      const def = TIERS[bar][tier] as TierDef
      earn(s, def.gift, ...giftSpot(s), ctx)
      ctx.emit({ type: 'tierReached', bar, tier, reward: def.reward, gift: def.gift })
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Town level and stars (design.md, Decision 10).

export const LEVEL_NAMES = [
  'Hamlet', 'Village', 'Large Village', 'Small Town', 'Market Town', 'Town', 'Large Town', 'Small City', 'City', 'Cozy Capital',
] as const
/** Total tiers needed for levels 1..10. */
export const LEVEL_THRESHOLDS = [0, 3, 6, 10, 15, 21, 28, 36, 45, 54] as const
export const MAX_LEVEL = LEVEL_THRESHOLDS.length
export const LEVEL_GIFT_PER_LEVEL = 30
export const STAR_GIFT = 150

/** Tiers reached across all bars, plus overflow tiers past tier 10. */
export function totalTiers(s: GameState): number {
  let n = 0
  for (const bar of BARS) n += tierOf(s.progress.best[bar]) + overflowTiers(s.progress.best[bar])
  return n
}

export function levelFor(total: number): number {
  let level = 1
  while (level < MAX_LEVEL && total >= (LEVEL_THRESHOLDS[level] as number)) level++
  return level
}

export function starsFor(total: number): number {
  return Math.max(0, total - (LEVEL_THRESHOLDS[MAX_LEVEL - 1] as number))
}

export function levelName(level: number): string {
  return LEVEL_NAMES[Math.max(1, Math.min(MAX_LEVEL, level)) - 1] as string
}

/** Progress from this level toward the next (0..1; 1 at Cozy Capital). */
export function levelProgress(s: GameState): number {
  const level = s.progress.level
  if (level >= MAX_LEVEL) return 1
  const lo = LEVEL_THRESHOLDS[level - 1] as number
  const hi = LEVEL_THRESHOLDS[level] as number
  return Math.max(0, Math.min(1, (totalTiers(s) - lo) / (hi - lo)))
}

/** Raise the level and stars to match the tiers reached, with a gift and event for each step. Never lowers them. */
export function updateLevel(s: GameState, ctx: SimContext): void {
  const total = totalTiers(s)
  const level = levelFor(total)
  while (s.progress.level < level) {
    const l = ++s.progress.level
    const gift = LEVEL_GIFT_PER_LEVEL * l
    earn(s, gift, ...giftSpot(s), ctx)
    ctx.emit({ type: 'levelUp', level: l, gift })
  }
  const stars = starsFor(total)
  while (s.progress.stars < stars) {
    const n = ++s.progress.stars
    earn(s, STAR_GIFT, ...giftSpot(s), ctx)
    ctx.emit({ type: 'star', n, gift: STAR_GIFT })
  }
}

/**
 * Bring progress in line with the town as it stands, with no gifts and no events: used when a town
 * is created or upgraded, so it doesn't celebrate what it already had (design.md, Decisions 11 and 13).
 */
export function syncProgressQuietly(s: GameState): void {
  updateBest(s)
  for (const bar of BARS) s.progress.rewarded[bar] = Math.max(s.progress.rewarded[bar], barTier(s, bar))
  const total = totalTiers(s)
  s.progress.level = Math.max(s.progress.level, levelFor(total))
  s.progress.stars = Math.max(s.progress.stars, starsFor(total))
}

// ---------------------------------------------------------------------------------------------
// System 92: once a second, recompute the bars, reward tiers, then the level (design.md, Decision 14).

system(92, (s, ctx) => {
  if (s.tick % TICK_HZ !== 0) return
  updateBest(s)
  rewardTiers(s, ctx)
  updateLevel(s, ctx)
})
