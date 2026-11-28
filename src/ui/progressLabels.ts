// Display text for the town bars, tier rewards, level badge and celebrations (pure, so it is testable).
import { BUILDINGS } from '../sim/buildings'
import { DECOR_SETS } from '../sim/decor'
import { MAX_LEVEL } from '../sim/features/progression'
import { BAR_NAMES, TIERS, tierOf, TIER_THRESHOLDS, MAX_TIER } from '../sim/tiers'
import type { AbilityId, Bar, SimEvent, TierReward } from '../sim/types'

export const BAR_ICONS: Record<Bar, string> = {
  comfort: '🏡', commerce: '🪙', nature: '🌿', industry: '⚙️', culture: '🎨', tourism: '🧳',
}

export const ABILITY_NAMES: Record<AbilityId, string> = {
  fasterPaths: 'Faster paths',
  manageAnywhere: 'Manage from anywhere',
  plantingBrush: 'Planting brush',
  autoPickup: 'Auto pick-up',
  copyBuilding: 'Copy buildings',
  quickTravel: 'Quick travel',
  eveningHours: 'Evening hours',
  autoSell: 'Auto-sell surplus',
  fasterRegrowth: 'Faster regrowth',
}

/** A reward's short name: "Wildflowers decorations", "Quick travel", "Windmill (coming soon)". */
export function rewardLabel(r: TierReward): string {
  if (r.kind === 'decor') return `${(DECOR_SETS as Record<string, { name: string }>)[r.set]?.name ?? r.set} decorations`
  if (r.kind === 'ability') return ABILITY_NAMES[r.id]
  if (r.kind === 'building') return BUILDINGS[r.type].name
  return `${r.name} (coming soon)`
}

/** What the next tier of a bar gives, or null at tier 10. */
export function nextRewardLabel(bar: Bar, best: number): string | null {
  const t = tierOf(best)
  const def = t >= MAX_TIER ? undefined : TIERS[bar][t + 1]
  return def ? rewardLabel(def.reward) : null
}

/** "40 / 80" toward the next tier, or "Maxed" at tier 10. */
export function tierScoreText(best: number): string {
  const t = tierOf(best)
  return t >= MAX_TIER ? 'Top tier' : `${Math.floor(best)} / ${TIER_THRESHOLDS[t]}`
}

/** "Village · Lv 2", with stars once the town is at the top level. */
export function levelBadgeText(level: number, name: string, stars: number): string {
  const star = level >= MAX_LEVEL && stars > 0 ? ` ${'★'.repeat(Math.min(stars, 5))}${stars > 5 ? `+${stars - 5}` : ''}` : ''
  return `${name} · Lv ${level}${star}`
}

/** "+8 🪙 +10 🌿": the claim button for a Notebook goal. */
export function claimText(reward: number, boost: number, bar: Bar): string {
  return `+${reward} 🪙 +${boost} ${BAR_ICONS[bar]}`
}

export interface Celebration {
  kind: 'tier' | 'level' | 'star'
  title: string
  line?: string
  gift: number
  note?: string
  icon: string
  /** Milliseconds on screen. */
  ms: number
}

/** The card for a progress event, or null for any other event. */
export function celebrationOf(e: SimEvent, levelNameOf: (level: number) => string): Celebration | null {
  if (e.type === 'tierReached') {
    return {
      kind: 'tier', icon: BAR_ICONS[e.bar], title: `${BAR_NAMES[e.bar]} tier ${e.tier}`, line: rewardLabel(e.reward), gift: e.gift,
      note: e.reward.kind === 'later' ? 'Coming in a later update' : undefined, ms: 4500,
    }
  }
  if (e.type === 'levelUp') {
    return { kind: 'level', icon: '🎉', title: `${levelNameOf(e.level)}!`, line: `Your town reached level ${e.level}`, gift: e.gift, ms: 5000 }
  }
  if (e.type === 'star') {
    return { kind: 'star', icon: '⭐', title: `Star ${e.n}`, line: 'Your town earned a star', gift: e.gift, ms: 4500 }
  }
  return null
}
