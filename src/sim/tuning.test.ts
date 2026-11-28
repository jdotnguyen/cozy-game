import { describe, expect, it } from 'vitest'
import { BUILDINGS } from './buildings'
import { coinsPerLogAsPlanks, coinsPerLogRaw, ITEMS, TUNING } from './tuning'

describe('tuning relationships (specs fix relationships, not numbers)', () => {
  it('processing pays: planks from one log earn more than the raw log', () => {
    expect(coinsPerLogAsPlanks()).toBeGreaterThan(coinsPerLogRaw())
  })

  it('crafted decorations sell for more than the planks they consume', () => {
    for (const [item, recipe] of Object.entries(TUNING.recipes)) {
      const price = ITEMS[item as keyof typeof ITEMS].price ?? 0
      expect(price, item).toBeGreaterThan(recipe.planks * (ITEMS.plank.price ?? 0))
    }
  })

  it('planted saplings grow faster than stumps regrow', () => {
    expect(TUNING.plantedSaplingGrowTicks).toBeLessThan(TUNING.stumpRegrowTicks)
  })

  it('paths are faster than grass', () => {
    expect(TUNING.pathSpeedMultiplier).toBeGreaterThan(1)
  })

  it('the first loop needs no coins: the sawmill and stall cost only logs', () => {
    expect(Object.keys(BUILDINGS.sawmill.cost)).toEqual(['log'])
    expect(Object.keys(BUILDINGS.marketStall.cost)).toEqual(['log'])
  })

  it('a townhouse costs a little less per resident than a cottage, but more in total and in space', () => {
    const total = (b: keyof typeof BUILDINGS) => Object.values(BUILDINGS[b].cost).reduce((a, n) => a + (n ?? 0), 0)
    const per = (b: 'cottage' | 'townhouse') => total(b) / (BUILDINGS[b].home?.residents ?? 1)
    expect(per('townhouse')).toBeLessThan(per('cottage'))
    expect(total('townhouse')).toBeGreaterThan(total('cottage'))
    const area = (b: 'cottage' | 'townhouse') => BUILDINGS[b].size[0] * BUILDINGS[b].size[1]
    expect(area('townhouse')).toBeGreaterThan(area('cottage'))
  })

  it('workplaces and homes match the design', () => {
    expect(BUILDINGS.foresterHut.workplace).toEqual({ role: 'forester', slots: 2 })
    expect(BUILDINGS.sawmill.workplace?.slots).toBe(1)
    expect(BUILDINGS.marketStall.workplace?.slots).toBe(1)
    expect(BUILDINGS.courierPost.workplace?.slots).toBe(3)
    expect(BUILDINGS.townhouse.home?.residents).toBe(2)
    expect(BUILDINGS.townSquare.solid).toBe(false)
  })

  it('the courier fallback default sits inside its range', () => {
    const f = TUNING.courierFallbackSecs
    expect(f.min).toBeLessThan(f.default)
    expect(f.default).toBeLessThan(f.max)
  })

  it('the daily action cap leaves slack for quirks within the workday', () => {
    const workdayTicks = (TUNING.duskAt - TUNING.dawnAt) * TUNING.dayTicks
    expect(TUNING.dailyActionCap * TUNING.workerActionTicks + TUNING.napTicks).toBeLessThan(workdayTicks)
  })

  it('a delivery is one carry, and outputs ask to be stored no later than a full carry', () => {
    expect(TUNING.storeAt).toBeLessThanOrEqual(TUNING.courierCarry)
    expect(TUNING.foresterCarryLogs).toBeLessThanOrEqual(TUNING.courierCarry)
  })

  it('backpack matches the spec: 8 slots of 99', () => {
    expect(TUNING.backpackSlots).toBe(8)
    expect(TUNING.stackSize).toBe(99)
  })

  it('first land purchase is affordable relative to early income', () => {
    // Selling one sawmill load of planks (a full backpack slot) should cover the first area.
    expect(TUNING.landBasePrice).toBeLessThanOrEqual(TUNING.stackSize * (ITEMS.plank.price ?? 0))
  })
})
