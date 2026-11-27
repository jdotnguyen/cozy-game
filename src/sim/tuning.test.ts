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

  it('backpack matches the spec: 8 slots of 99', () => {
    expect(TUNING.backpackSlots).toBe(8)
    expect(TUNING.stackSize).toBe(99)
  })

  it('first land purchase is affordable relative to early income', () => {
    // Selling one sawmill load of planks (a full backpack slot) should cover the first area.
    expect(TUNING.landBasePrice).toBeLessThanOrEqual(TUNING.stackSize * (ITEMS.plank.price ?? 0))
  })
})
