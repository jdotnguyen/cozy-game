// Bar tiers and the tier rewards registry: pure data and checks with no feature imports, so any
// module (world.ts for faster paths, commands for abilities) can ask what the town has unlocked
// (town-progression spec; design.md, Decisions 2 and 3).
import { DECOR_SETS, type DecorSetId } from './decor'
import { BARS, type AbilityId, type Bar, type BuildingType, type GameState, type TierReward } from './types'

// ---------------------------------------------------------------------------------------------
// Tiers (design.md, Decision 2).

/** Scores at which tiers 1..10 are reached. Shared by every bar. */
export const TIER_THRESHOLDS = [30, 80, 160, 280, 450, 700, 1000, 1400, 1900, 2500] as const
export const MAX_TIER = TIER_THRESHOLDS.length
/** Past tier 10, every further this many points is an overflow tier (counts toward stars). */
export const OVERFLOW_STEP = 600

/** The tier a score has reached (0..10). */
export function tierOf(score: number): number {
  let t = 0
  while (t < MAX_TIER && score >= (TIER_THRESHOLDS[t] as number)) t++
  return t
}

/** Overflow tiers past tier 10. */
export function overflowTiers(score: number): number {
  const top = TIER_THRESHOLDS[MAX_TIER - 1] as number
  return score < top ? 0 : Math.floor((score - top) / OVERFLOW_STEP)
}

/** Each bar's tier from its best score. */
export function barTier(s: GameState, bar: Bar): number {
  return tierOf(s.progress.best[bar])
}

/** Progress from the current tier toward the next (0..1; 1 at tier 10). */
export function tierProgress(score: number): number {
  const t = tierOf(score)
  if (t >= MAX_TIER) return 1
  const lo = t === 0 ? 0 : (TIER_THRESHOLDS[t - 1] as number)
  const hi = TIER_THRESHOLDS[t] as number
  return (score - lo) / (hi - lo)
}

// ---------------------------------------------------------------------------------------------
// The tier rewards registry (design.md, Decision 3 and the tier table).

export interface TierDef {
  reward: TierReward
  /** Coins given once when the tier is first reached: placeholders only. */
  gift: number
}

const decor = (set: DecorSetId): TierReward => ({ kind: 'decor', set })
const ability = (id: AbilityId): TierReward => ({ kind: 'ability', id })
const building = (type: BuildingType): TierReward => ({ kind: 'building', type })
const later = (name: string, change: string): TierReward => ({ kind: 'later', name, change })

/** Placeholders give 20 x tier coins until the named change ships them; shipped rewards give none. */
export const PLACEHOLDER_GIFT_PER_TIER = 20

function rows(list: TierReward[]): TierDef[] {
  // Index 0 is unused so TIERS[bar][tier] reads naturally.
  return [{ reward: later('', ''), gift: 0 }, ...list.map((reward, i) => ({ reward, gift: reward.kind === 'later' ? PLACEHOLDER_GIFT_PER_TIER * (i + 1) : 0 }))]
}

export const TIERS: Record<Bar, TierDef[]> = {
  comfort: rows([
    decor('gardenSeating'),
    ability('fasterPaths'),
    decor('lamplight'),
    building('familyHouse'),
    decor('picnic'),
    ability('eveningHours'),
    later('Cottage gardens: hedges, garden fences and a gate', 'later'),
    later('Bigger backpack: 12 slots', 'later'),
    later('Fountain plaza: ring statue, columns and planters', 'later'),
    later('Grand manor (a home for 6) and the clock tower', 'later'),
  ]),
  commerce: rows([
    decor('marketDressing'),
    ability('manageAnywhere'),
    decor('signsBins'),
    ability('autoSell'),
    decor('cafeTerrace'),
    later('Courier carts: couriers carry 30', 'later'),
    later('Market hall dressing', 'later'),
    later('Courier vans: couriers ride and carry 40', 'later'),
    later('Fairground bunting', 'later'),
    later('Trade deals and the grand market hall', 'later'),
  ]),
  nature: rows([
    decor('wildflowers'),
    ability('plantingBrush'),
    decor('rockGarden'),
    ability('fasterRegrowth'),
    decor('woodland'),
    building('orchard'),
    later('Bridges: wooden and stone bridges over water', 'later'),
    later('Windmill', 'later'),
    later('Topiary: triangle bushes and large pots', 'later'),
    later('Nature reserve and the ancient tree', 'later'),
  ]),
  industry: rows([
    decor('workyard'),
    ability('autoPickup'),
    decor('toolshed'),
    building('warehouse'),
    decor('yardMachinery'),
    later('Second shift: the sawmill keeps sawing until midnight', 'later'),
    later('Containers: shipping containers', 'later'),
    later('Freight depot', 'later'),
    later('Water tower and windmill set', 'later'),
    later('Export by freight train and the freight station', 'later'),
  ]),
  culture: rows([
    decor('statues'),
    ability('copyBuilding'),
    decor('gardenArt'),
    later('Festivals: an occasional festival day in the square', 'later'),
    decor('readingNook'),
    building('craftWorkshop'),
    later('Amphitheatre set', 'later'),
    later('Carousel ride', 'later'),
    later('Fairground set', 'later'),
    later('Theme-park ride and the grand coaster', 'later'),
  ]),
  tourism: rows([
    decor('welcome'),
    ability('quickTravel'),
    decor('park'),
    building('shuttleStop'),
    decor('campsite'),
    building('trainStation'),
    later('Harbour set: boats as decoration', 'later'),
    later('Overview map', 'later'),
    later('Ferry', 'later'),
    later('Airport and the control tower', 'later'),
  ]),
}

/** Where a reward is granted: the bar and tier whose row gives it, or null if no row does. */
function grantingTier(match: (r: TierReward) => boolean, table: Record<Bar, TierDef[]> = TIERS): { bar: Bar; tier: number } | null {
  for (const bar of BARS) {
    const list = table[bar]
    for (let tier = 1; tier < list.length; tier++) if (match((list[tier] as TierDef).reward)) return { bar, tier }
  }
  return null
}

/** Shipped-table lookups, memoised: abilities are checked on hot paths (tileSpeed in pathfinding). */
const abilityMemo = new Map<AbilityId, { bar: Bar; tier: number } | null>()

/** Where an ability is granted (for "Nature tier 2" labels). */
export function abilityTier(id: AbilityId, table = TIERS): { bar: Bar; tier: number } | null {
  if (table !== TIERS) return grantingTier((r) => r.kind === 'ability' && r.id === id, table)
  let at = abilityMemo.get(id)
  if (at === undefined) {
    at = grantingTier((r) => r.kind === 'ability' && r.id === id)
    abilityMemo.set(id, at)
  }
  return at
}

/** Where a reward building is granted. */
export function buildingTier(type: BuildingType, table = TIERS): { bar: Bar; tier: number } | null {
  return grantingTier((r) => r.kind === 'building' && r.type === type, table)
}

/** A reward building's tier has been reached (sandbox counts as reached). Derived from best, as abilities are. */
export function isRewardBuildingUnlocked(s: GameState, type: BuildingType, table = TIERS): boolean {
  if (s.settings.everythingUnlocked) return true
  const at = buildingTier(type, table)
  return !!at && barTier(s, at.bar) >= at.tier
}

/** "Industry tier 4": what unlocks a reward building. */
export function buildingUnlockLabel(type: BuildingType): string {
  const at = buildingTier(type)
  return at ? `${BAR_NAMES[at.bar]} tier ${at.tier}` : 'a later version'
}

export function decorSetTier(set: DecorSetId, table = TIERS): { bar: Bar; tier: number } | null {
  return grantingTier((r) => r.kind === 'decor' && r.set === set, table)
}

/**
 * Whether the town has an ability: in sandbox, or once the tier granting it is reached. Derived from
 * the best score, not from `rewarded`, so a reward shipped later reaches towns already past it.
 */
export function hasAbility(s: GameState, id: AbilityId, table = TIERS): boolean {
  if (s.settings.everythingUnlocked) return true
  const at = abilityTier(id, table)
  return !!at && barTier(s, at.bar) >= at.tier
}

export function isDecorSetUnlocked(s: GameState, set: DecorSetId, table = TIERS): boolean {
  if (s.settings.everythingUnlocked) return true
  const at = decorSetTier(set, table)
  return !!at && barTier(s, at.bar) >= at.tier
}

/** Every decoration set the town can place from. */
export function unlockedDecorSets(s: GameState): DecorSetId[] {
  return (Object.keys(DECOR_SETS) as DecorSetId[]).filter((set) => isDecorSetUnlocked(s, set))
}


export const BAR_NAMES: Record<Bar, string> = {
  comfort: 'Comfort', commerce: 'Commerce', nature: 'Nature', industry: 'Industry', culture: 'Culture', tourism: 'Tourism',
}

/** "Nature tier 2": what unlocks an ability, for locked buttons and rejections. */
export function abilityLabel(id: AbilityId): string {
  const at = abilityTier(id)
  return at ? `${BAR_NAMES[at.bar]} tier ${at.tier}` : 'a later version'
}
