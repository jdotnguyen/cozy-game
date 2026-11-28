// Town-progression spec: the six bars, their sources, and scores that never drop (task 2.1).
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { blankTown, ctx, exec, P, rejection, run } from '../testing'
import { TICK_HZ } from '../tuning'
import { BARS, Floor, type BlueprintEntity, type GameState } from '../types'
import { addEntity, newId, tileIndex } from '../world'
import { completeBlueprint } from './building'
import { sellAt } from './economy'
import {
  ACTIVITY_BARS, BUILDING_BARS, currentBars, hasAbility, isDecorSetUnlocked, levelFor, levelName, MAX_TIER, overflowTiers, syncProgressQuietly, TIER_THRESHOLDS,
  TIERS, tierOf, totalTiers, unlockedDecorSets,
} from './progression'

/** Run long enough for system 92 to recompute the bars. */
const settle = (sim: ReturnType<typeof blankTown>['sim']) => run(sim, TICK_HZ + 1)

function blueprint(s: GameState, type: 'cottage', x: number, z: number): BlueprintEntity {
  return addEntity<BlueprintEntity>(s, { id: newId(s), kind: 'blueprint', type, x, z, rot: 0, w: 3, d: 3, variant: 0, needed: {}, delivered: {}, constructing: 0 })
}

describe('six town bars', () => {
  it('Building a cottage: Comfort rises by the cottage’s Comfort value', () => {
    const { sim, s } = blankTown()
    settle(sim)
    const before = currentBars(s).comfort
    completeBlueprint(s, blueprint(s, 'cottage', 10, 10), ctx)
    expect(currentBars(s).comfort - before).toBe(BUILDING_BARS.cottage.comfort)
    settle(sim)
    expect(s.progress.best.comfort).toBeGreaterThanOrEqual(before + (BUILDING_BARS.cottage.comfort ?? 0))
  })

  it('Each bar has its sources: homes, sales, planted trees, sawn planks, crafts and road tiles', () => {
    const { sim, s } = blankTown()
    settle(sim)
    const rises = (act: () => void) => {
      const before = currentBars(s)
      act()
      s.navVersion++
      const after = currentBars(s)
      return BARS.filter((b) => after[b] > before[b])
    }
    expect(rises(() => makeBuilding(s, 'cottage', 10, 10))).toContain('comfort')
    const stall = makeBuilding(s, 'marketStall', 20, 10)
    expect(rises(() => sellAt(s, stall, 'plank', 10, ctx))).toContain('commerce')
    expect(rises(() => { s.notebook.stats['planted:tree'] = (s.notebook.stats['planted:tree'] ?? 0) + 1 })).toContain('nature')
    expect(rises(() => { s.notebook.stats['sawn:plank'] = (s.notebook.stats['sawn:plank'] ?? 0) + 10 })).toContain('industry')
    expect(rises(() => { s.notebook.stats['crafted'] = (s.notebook.stats['crafted'] ?? 0) + 1 })).toContain('culture')
    expect(rises(() => { for (let x = 0; x < 4; x++) s.map.floor[tileIndex(s, x, 40)] = Floor.Road })).toContain('tourism')
  })

  it('every buildable type adds to at least one bar', () => {
    for (const [type, v] of Object.entries(BUILDING_BARS)) expect(Object.values(v).some((n) => n > 0), type).toBe(true)
  })

  it('Sales raise Commerce, whether the mayor or a keeper made them', () => {
    const { sim, s, p } = blankTown()
    const stall = makeBuilding(s, 'marketStall', 10, 10)
    settle(sim)
    const before = s.progress.best.commerce
    // The mayor sells 50 coins' worth...
    p.x = 9.5
    p.z = 10.5
    p.backpack[0] = { item: 'log', qty: 50 }
    p.activeSlot = 0
    expect(rejection(exec(sim, { type: 'interact', playerId: P, targetId: stall.id }))).toBeUndefined()
    // ...and a keeper the other 50 (the keeper's sales go through the same path).
    sellAt(s, stall, 'log', 50, ctx)
    settle(sim)
    const perCoins = ACTIVITY_BARS.find((a) => a.stat === 'earned:sales')!
    expect(s.progress.best.commerce - before).toBe(Math.floor(100 / perCoins.per) * perCoins.value)
  })
})

describe('bars never drop', () => {
  function benchTown() {
    const t = blankTown()
    t.p.x = 9.5
    t.p.z = 10.5
    t.p.backpack[0] = { item: 'bench', qty: 1 }
    settle(t.sim)
    return t
  }

  it('Pick up a bench: the Comfort score stays the same', () => {
    const { sim, s } = benchTown()
    expect(rejection(exec(sim, { type: 'placeBlueprint', playerId: P, building: 'bench', x: 11, z: 10, rot: 0 }))).toBeUndefined()
    settle(sim)
    const withBench = s.progress.best.comfort
    const id = s.map.occupant[tileIndex(s, 11, 10)] as string
    expect(rejection(exec(sim, { type: 'pickUpBuilding', playerId: P, id }))).toBeUndefined()
    settle(sim)
    expect(currentBars(s).comfort).toBeLessThan(withBench)
    expect(s.progress.best.comfort).toBe(withBench)
  })

  it('No farming: removing a bench and placing it again ends where it was', () => {
    const { sim, s } = benchTown()
    exec(sim, { type: 'placeBlueprint', playerId: P, building: 'bench', x: 11, z: 10, rot: 0 })
    settle(sim)
    const before = { ...s.progress.best }
    for (let k = 0; k < 5; k++) {
      const id = s.map.occupant[tileIndex(s, 11, 10)] as string
      exec(sim, { type: 'pickUpBuilding', playerId: P, id })
      settle(sim)
      exec(sim, { type: 'placeBlueprint', playerId: P, building: 'bench', x: 11, z: 10, rot: 0 })
      settle(sim)
    }
    expect(s.progress.best).toEqual(before)
  })
})

describe('tiers', () => {
  it('tiers come from the shared thresholds, with overflow tiers past tier 10', () => {
    expect(tierOf(0)).toBe(0)
    expect(tierOf(29.9)).toBe(0)
    expect(tierOf(30)).toBe(1)
    expect(tierOf(2499)).toBe(9)
    expect(tierOf(2500)).toBe(MAX_TIER)
    expect(tierOf(99999)).toBe(MAX_TIER)
    expect(overflowTiers(2500)).toBe(0)
    expect(overflowTiers(3100)).toBe(1)
    expect(overflowTiers(3699)).toBe(1)
    expect([...TIER_THRESHOLDS].every((t, i, a) => i === 0 || t > (a[i - 1] as number))).toBe(true)
  })

  it('the registry has all 60 rows: odd tiers are sets or placeholders, every tier-2 row is an ability', () => {
    for (const bar of BARS) {
      expect(TIERS[bar]).toHaveLength(MAX_TIER + 1)
      expect(TIERS[bar][2]?.reward.kind, bar).toBe('ability')
      for (const t of [1, 3, 5]) expect(TIERS[bar][t]?.reward.kind, `${bar} ${t}`).toBe('decor')
      for (let t = 1; t <= MAX_TIER; t++) {
        const row = TIERS[bar][t]!
        expect(row.gift, `${bar} ${t}`).toBe(row.reward.kind === 'later' ? 20 * t : 0)
      }
    }
  })

  it('abilities and decoration sets unlock from the best score, and all of them in sandbox', () => {
    const { s } = blankTown()
    s.settings.everythingUnlocked = false
    expect(hasAbility(s, 'quickTravel')).toBe(false)
    expect(isDecorSetUnlocked(s, 'wildflowers')).toBe(false)
    s.progress.best.nature = TIER_THRESHOLDS[0]
    expect(isDecorSetUnlocked(s, 'wildflowers')).toBe(true)
    expect(isDecorSetUnlocked(s, 'rockGarden')).toBe(false)
    expect(hasAbility(s, 'plantingBrush')).toBe(false)
    s.progress.best.nature = TIER_THRESHOLDS[1]
    expect(hasAbility(s, 'plantingBrush')).toBe(true)
    expect(unlockedDecorSets(s)).toEqual(['wildflowers'])
    s.settings.everythingUnlocked = true
    expect(hasAbility(s, 'quickTravel')).toBe(true)
    expect(unlockedDecorSets(s)).toHaveLength(18)
  })

  it('the bars are recomputed once a second, not every tick', () => {
    const { sim, s } = blankTown()
    // Step to just past a recompute, then add a cottage.
    while (s.tick % TICK_HZ !== 1) sim.tick()
    const before = s.progress.best.comfort
    makeBuilding(s, 'cottage', 10, 10)
    run(sim, TICK_HZ - 1) // systems see ticks 1..19
    expect(s.progress.best.comfort).toBe(before)
    run(sim, 1)
    expect(s.progress.best.comfort).toBeGreaterThanOrEqual(before + (BUILDING_BARS.cottage.comfort ?? 0))
  })
})

describe('tier rewards (task 2.2)', () => {
  const events = (sim: ReturnType<typeof blankTown>['sim']) => {
    sim.drainEvents()
    settle(sim)
    return sim.drainEvents()
  }

  it('Tier reached: Nature tier 1 names its decoration set, which can then be placed', () => {
    const { sim, s } = blankTown()
    s.settings.everythingUnlocked = false
    settle(sim)
    const perTree = ACTIVITY_BARS.find((a) => a.stat === 'planted:tree')!.value
    s.notebook.stats['planted:tree'] = Math.ceil(TIER_THRESHOLDS[0] / perTree)
    const ev = events(sim)
    const tier = ev.filter((e) => e.type === 'tierReached')
    expect(tier).toEqual([{ type: 'tierReached', bar: 'nature', tier: 1, reward: { kind: 'decor', set: 'wildflowers' }, gift: 0 }])
    expect(isDecorSetUnlocked(s, 'wildflowers')).toBe(true)
    expect(s.progress.rewarded.nature).toBe(1)
    // Rewarded once: nothing more on later seconds.
    expect(events(sim).filter((e) => e.type === 'tierReached')).toEqual([])
  })

  it('Placeholder rewards: Tourism tier 7 gives its coin gift and says the harbour set is coming; shipped tiers give none', () => {
    const { sim, s } = blankTown()
    settle(sim)
    const coins = s.coins
    s.progress.best.tourism = TIER_THRESHOLDS[6]
    const ev = events(sim)
    const tiers = ev.filter((e) => e.type === 'tierReached')
    expect(tiers.map((e) => e.type === 'tierReached' && e.tier)).toEqual([1, 2, 3, 4, 5, 6, 7])
    const at = (n: number) => tiers[n - 1]!
    expect(at(4).type === 'tierReached' && at(4).reward).toEqual({ kind: 'building', type: 'shuttleStop' })
    expect(at(4).type === 'tierReached' && at(4).gift).toBe(0)
    expect(at(6).type === 'tierReached' && at(6).reward).toEqual({ kind: 'building', type: 'trainStation' })
    expect(at(7).type === 'tierReached' && at(7).reward).toEqual({ kind: 'later', name: 'Harbour set: boats as decoration', change: 'later' })
    expect(at(7).type === 'tierReached' && at(7).gift).toBe(140)
    // Only the placeholder pays a tier gift; the rest of the coins are level-up gifts.
    const levelGifts = ev.reduce((n, e) => n + (e.type === 'levelUp' ? e.gift : 0), 0)
    expect(s.coins - coins).toBe(140 + levelGifts)
  })

  it('a reward shipped later reaches a town already past its tier, with no new tierReached', () => {
    const { sim, s } = blankTown()
    s.settings.everythingUnlocked = false
    s.progress.best.comfort = TIER_THRESHOLDS[3]
    settle(sim)
    expect(s.progress.rewarded.comfort).toBe(4)
    // A later change turns Comfort 4 (a placeholder) into an ability.
    const shipped = { ...TIERS, comfort: TIERS.comfort.map((row, t) => (t === 4 ? { reward: { kind: 'ability' as const, id: 'familyHouse' as never }, gift: 0 } : row)) }
    expect(hasAbility(s, 'familyHouse' as never, shipped)).toBe(true)
    expect(hasAbility(s, 'familyHouse' as never)).toBe(false)
    expect(events(sim).filter((e) => e.type === 'tierReached')).toEqual([])
  })
})

describe('town level and stars (task 2.3)', () => {
  it('Level up: passing the level 2 threshold makes the town a Village', () => {
    const { sim, s } = blankTown()
    settle(sim)
    expect(s.progress.level).toBe(1)
    expect(levelName(s.progress.level)).toBe('Hamlet')
    s.progress.best.comfort = TIER_THRESHOLDS[0]
    s.progress.best.commerce = TIER_THRESHOLDS[0]
    settle(sim)
    expect(s.progress.level).toBe(1)
    s.progress.best.nature = TIER_THRESHOLDS[0]
    sim.drainEvents()
    settle(sim)
    expect(s.progress.level).toBe(2)
    expect(levelName(2)).toBe('Village')
    expect(sim.drainEvents().filter((e) => e.type === 'levelUp')).toEqual([{ type: 'levelUp', level: 2, gift: 60 }])
  })

  it('First star: a Cozy Capital that keeps growing past the next star step earns a star and its gift', () => {
    const { sim, s } = blankTown()
    for (const bar of BARS) s.progress.best[bar] = TIER_THRESHOLDS[9]
    settle(sim)
    expect(totalTiers(s)).toBe(60)
    expect(s.progress.level).toBe(10)
    expect(levelName(10)).toBe('Cozy Capital')
    // 60 tiers: 6 past the level 10 threshold of 54.
    expect(s.progress.stars).toBe(6)
    const coins = s.coins
    s.progress.best.culture = TIER_THRESHOLDS[9] + 600
    sim.drainEvents()
    settle(sim)
    expect(s.progress.stars).toBe(7)
    expect(sim.drainEvents().filter((e) => e.type === 'star')).toEqual([{ type: 'star', n: 7, gift: 150 }])
    expect(s.coins - coins).toBe(150)
  })

  it('levels follow the thresholds and never drop', () => {
    expect([0, 2, 3, 5, 6, 10, 15, 21, 28, 36, 45, 54, 80].map(levelFor)).toEqual([1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10])
    const { sim, s } = blankTown()
    s.progress.best.comfort = TIER_THRESHOLDS[4]
    settle(sim)
    expect(s.progress.level).toBe(2)
    // Even if a stored best were lower, the level stays.
    s.progress.best.comfort = 0
    settle(sim)
    expect(s.progress.level).toBe(2)
  })

  it('syncing quietly (creation, upgrades) marks what is reached without gifts or events', () => {
    const { sim, s } = blankTown()
    s.progress.best.industry = TIER_THRESHOLDS[2]
    const coins = s.coins
    syncProgressQuietly(s)
    expect(s.progress.rewarded.industry).toBe(3)
    expect(s.progress.level).toBe(2)
    sim.drainEvents()
    settle(sim)
    expect(sim.drainEvents().filter((e) => e.type === 'tierReached' || e.type === 'levelUp')).toEqual([])
    expect(s.coins).toBe(coins)
  })
})
