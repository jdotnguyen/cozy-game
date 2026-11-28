import { describe, expect, it } from 'vitest'
import { levelName } from '../sim/features/progression'
import { celebrationOf, claimText, levelBadgeText, nextRewardLabel, rewardLabel, tierScoreText } from './progressLabels'

describe('progress labels', () => {
  it('names each kind of reward', () => {
    expect(rewardLabel({ kind: 'decor', set: 'wildflowers' })).toBe('Wildflowers decorations')
    expect(rewardLabel({ kind: 'ability', id: 'quickTravel' })).toBe('Quick travel')
    expect(rewardLabel({ kind: 'later', name: 'Windmill', change: 'later' })).toBe('Windmill (coming soon)')
  })

  it('finds the next reward and score', () => {
    expect(nextRewardLabel('nature', 0)).toBe('Wildflowers decorations')
    expect(nextRewardLabel('nature', 30)).toBe('Planting brush')
    expect(nextRewardLabel('nature', 99999)).toBeNull()
    expect(tierScoreText(40)).toBe('40 / 80')
    expect(tierScoreText(99999)).toBe('Top tier')
  })

  it('shows stars only at the top level', () => {
    expect(levelBadgeText(2, 'Village', 0)).toBe('Village · Lv 2')
    expect(levelBadgeText(2, 'Village', 1)).toBe('Village · Lv 2')
    expect(levelBadgeText(10, 'Cozy Capital', 2)).toBe('Cozy Capital · Lv 10 ★★')
  })

  it('formats the claim button', () => {
    expect(claimText(8, 10, 'nature')).toBe('+8 🪙 +10 🌿')
  })

  it('builds celebration cards', () => {
    const t = celebrationOf({ type: 'tierReached', bar: 'comfort', tier: 4, reward: { kind: 'later', name: 'Family house', change: 'change 2' }, gift: 80 }, levelName)
    expect(t).toMatchObject({ kind: 'tier', title: 'Comfort tier 4', gift: 80, note: 'Coming in a later update' })
    expect(celebrationOf({ type: 'levelUp', level: 2, gift: 60 }, levelName)).toMatchObject({ kind: 'level', title: 'Village!', gift: 60 })
    expect(celebrationOf({ type: 'star', n: 1, gift: 150 }, levelName)?.kind).toBe('star')
    expect(celebrationOf({ type: 'pickup' } as never, levelName)).toBeNull()
  })
})
