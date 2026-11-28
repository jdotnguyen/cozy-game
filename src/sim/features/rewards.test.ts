// The change 2 tier rewards (visitors-and-chains tasks 3.1 and 3.2; town-progression spec).
import { describe, expect, it } from 'vitest'
import { BUILDINGS } from '../buildings'
import { makeBuilding } from '../construct'
import { isOpenFor, onDutyAt } from '../duty'
import { addItem, countItem } from '../inventory'
import { addResident, addTree, atTime, blankTown, exec, P, rejection, run } from '../testing'
import { TICK_HZ, TUNING } from '../tuning'
import type { Bar, GameState } from '../types'
import { updateDeliveries } from './deliveries'
import { TIER_THRESHOLDS } from './progression'
import { chopTree } from './trees'

/** A blank town that is not in sandbox, so rewards come only from tiers. */
function town() {
  const t = blankTown('REWARDS')
  t.s.settings.everythingUnlocked = false
  // The blank town is made in sandbox, which lists every building; keep only what milestones unlock.
  t.s.unlockedBuildings = t.s.unlockedBuildings.filter((b) => BUILDINGS[b].unlock !== 'reward')
  atTime(t.s, 0.3)
  return t
}

const reach = (s: GameState, bar: Bar, tier: number) => { s.progress.best[bar] = TIER_THRESHOLDS[tier - 1]! }
const place = (t: ReturnType<typeof town>, building: 'warehouse' | 'shuttleStop' | 'familyHouse', x: number, z: number) =>
  rejection(exec(t.sim, { type: 'placeBlueprint', playerId: P, building, x, z, rot: 0 }))

describe('reward buildings (task 3.1)', () => {
  it('Locked warehouse: below Industry tier 4 it is refused with its unlock label, at tier 4 it can be placed', () => {
    const t = town()
    reach(t.s, 'industry', 3)
    expect(place(t, 'warehouse', 20, 20)).toBe('Warehouse unlocks at Industry tier 4')
    reach(t.s, 'industry', 4)
    expect(place(t, 'warehouse', 20, 20)).toBeUndefined()
  })

  it('Only one: a second shuttle stop is refused, even while the first is still a blueprint', () => {
    const t = town()
    reach(t.s, 'tourism', 4)
    expect(place(t, 'shuttleStop', 20, 20)).toBeUndefined()
    expect(place(t, 'shuttleStop', 30, 30)).toBe('The town already has a shuttle stop')
  })

  it('Family house: a completed family house gets 3 residents, as other homes do', () => {
    const t = town()
    const house = makeBuilding(t.s, 'familyHouse', 20, 20)
    run(t.sim, 2)
    expect(house.homeOf).toHaveLength(3)
  })

  it('the warehouse is storage with 48 slots that couriers store into', () => {
    const t = town()
    const wh = makeBuilding(t.s, 'warehouse', 20, 20)
    expect(wh.storage).toHaveLength(48)
    const hut = makeBuilding(t.s, 'foresterHut', 30, 30)
    hut.staffLimit = 0
    addItem(hut.out, 'log', 25)
    updateDeliveries(t.s)
    expect(t.s.deliveries.some((d) => d.from === hut.id && d.item === 'log')).toBe(true)
  })
})

describe('faster regrowth (Nature tier 4)', () => {
  function regrowTicks(fast: boolean, owned: boolean): number {
    const t = town()
    if (fast) reach(t.s, 'nature', 4)
    const tree = addTree(t.s, 30, 30)
    if (!owned) {
      const a = t.s.land.areaSize
      t.s.land.owned[Math.floor(30 / a) * t.s.land.cols + Math.floor(30 / a)] = false
    }
    const ctx = { emit: () => {} }
    while (tree.stage === 'tree') chopTree(t.s, tree, ctx, 29, 30)
    let n = 0
    while ((tree.stage as string) !== 'tree' && n < TUNING.stumpRegrowTicks * 2) { t.sim.tick(); n++ }
    return n
  }

  it('Regrowth: a stump on owned land regrows in half the time; one outside the town’s land as before', () => {
    const normal = regrowTicks(false, true)
    expect(normal).toBeGreaterThanOrEqual(TUNING.stumpRegrowTicks - 1)
    expect(regrowTicks(true, true)).toBeLessThanOrEqual(Math.ceil(TUNING.stumpRegrowTicks / 2) + 1)
    expect(regrowTicks(true, false)).toBeGreaterThanOrEqual(TUNING.stumpRegrowTicks - 1)
  }, 30_000)
})

describe('evening hours (Comfort tier 6)', () => {
  function bakeryAtDusk(withAbility: boolean, withLamp: boolean) {
    const t = town()
    if (withAbility) reach(t.s, 'comfort', 6)
    const bakery = makeBuilding(t.s, 'bakery', 30, 30)
    if (withLamp) makeBuilding(t.s, 'lamp', 33, 30)
    const r = addResident(t.s, 30.5, 32.6)
    exec(t.sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId: bakery.id })
    addItem(bakery.storage, 'wheat', 20)
    atTime(t.s, TUNING.duskAt + 0.01)
    return { ...t, bakery, r }
  }

  it('Lit bakery: with evening hours and a lamp beside it, its baker keeps baking after dusk', () => {
    const { s, sim, bakery, r } = bakeryAtDusk(true, true)
    expect(isOpenFor(s, bakery)).toBe(true)
    run(sim, 20 * TICK_HZ)
    expect(onDutyAt(s, r, bakery)).toBe(true)
    expect(countItem(bakery.out, 'bread')).toBeGreaterThan(0)
  })

  it('a bakery without a lamp closes at dusk, and so does a lit one without the ability', () => {
    for (const [ability, lamp] of [[true, false], [false, true]] as const) {
      const { s, sim, bakery } = bakeryAtDusk(ability, lamp)
      expect(isOpenFor(s, bakery)).toBe(false)
      run(sim, 20 * TICK_HZ)
      expect(countItem(bakery.out, 'bread')).toBe(0)
    }
  })

  it('evening hours end 2 in-game hours after dusk', () => {
    const { s, bakery } = bakeryAtDusk(true, true)
    atTime(s, TUNING.duskAt + TUNING.eveningHours + 0.005)
    expect(isOpenFor(s, bakery)).toBe(false)
  })

})

describe('auto-sell surplus (Commerce tier 4)', () => {
  function surplusTown(withAbility: boolean) {
    const t = town()
    if (withAbility) reach(t.s, 'commerce', 4)
    const crate = makeBuilding(t.s, 'crate', 20, 30)
    crate.storage[0] = { item: 'log', qty: 70 }
    const stall = makeBuilding(t.s, 'marketStall', 30, 30)
    const post = makeBuilding(t.s, 'courierPost', 25, 36)
    exec(t.sim, { type: 'assignWorker', playerId: P, residentId: addResident(t.s, 30.5, 32.6).id, workplaceId: stall.id })
    exec(t.sim, { type: 'assignWorker', playerId: P, residentId: addResident(t.s, 26, 39).id, workplaceId: post.id })
    return { ...t, crate, stall }
  }

  it('Surplus logs: with the keep level at 40 and 70 stored, logs are sold until storage is down to 40', () => {
    const { s, sim, crate } = surplusTown(true)
    const coins = s.coins
    run(sim, 90 * TICK_HZ)
    expect(countItem(crate.storage, 'log')).toBeLessThanOrEqual(TUNING.keepLevel.default)
    expect(countItem(crate.storage, 'log')).toBeGreaterThanOrEqual(TUNING.keepLevel.default - TUNING.courierCarry)
    expect(s.coins).toBeGreaterThan(coins)
  }, 30_000)

  it('without the ability, unticked logs stay in storage', () => {
    const { s, sim, crate } = surplusTown(false)
    const coins = s.coins
    run(sim, 60 * TICK_HZ)
    expect(countItem(crate.storage, 'log')).toBe(70)
    expect(s.coins).toBe(coins)
  }, 30_000)
})

describe('evening hours and Lamplight decorations', () => {
  it('a Round floor lamp beside a bakery keeps it open after dusk, as a lamp does', () => {
    const t = town()
    reach(t.s, 'comfort', 6)
    const bakery = makeBuilding(t.s, 'bakery', 30, 30)
    makeBuilding(t.s, 'decor', 33, 30, 0, 0, 'roundFloorLamp')
    atTime(t.s, TUNING.duskAt + 0.01)
    expect(isOpenFor(t.s, bakery)).toBe(true)
  })
})
