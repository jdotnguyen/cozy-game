// Production-chains spec (visitors-and-chains tasks 2.1 and 2.2): recipe workplaces, their staff and
// their deliveries.
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { addItem, countItem } from '../inventory'
import { addResident, atTime, blankTown, exec, P, rejection, run } from '../testing'
import { TICK_HZ, TUNING } from '../tuning'
import type { BuildingEntity, ResidentEntity } from '../types'
import { updateDeliveries } from './deliveries'
import { TIER_THRESHOLDS } from './progression'
import { RECIPES, recipeProblem } from './recipes'

function town(sandbox = true) {
  const t = blankTown('RECIPES')
  t.s.settings.everythingUnlocked = sandbox
  atTime(t.s, 0.3)
  return t
}

function hire(sim: ReturnType<typeof town>['sim'], r: ResidentEntity, workplaceId: string) {
  expect(rejection(exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId }))).toBeUndefined()
}

/** A staffed building with its worker standing at it. */
function staffed(t: ReturnType<typeof town>, type: BuildingEntity['type'], x: number, z: number): BuildingEntity {
  const b = makeBuilding(t.s, type, x, z)
  hire(t.sim, addResident(t.s, x + 0.5, z + b.d + 0.6), b.id)
  return b
}

describe('recipe workplaces', () => {
  it('Bread: a bakery holding 2 wheat with its baker on duty makes 1 bread', () => {
    const t = town()
    const bakery = staffed(t, 'bakery', 30, 30)
    addItem(bakery.storage, 'wheat', 2)
    run(t.sim, RECIPES.bread.ticks + TICK_HZ * 3)
    expect(countItem(bakery.out, 'bread')).toBe(1)
    expect(countItem(bakery.storage, 'wheat')).toBe(0)
    expect(t.s.notebook.stats['made:bread']).toBe(1)
  })

  it('Not worked: a bakery with wheat but no one working it makes nothing', () => {
    const t = town()
    const bakery = makeBuilding(t.s, 'bakery', 30, 30)
    bakery.staffLimit = 0
    addItem(bakery.storage, 'wheat', 4)
    run(t.sim, RECIPES.bread.ticks * 3)
    expect(countItem(bakery.out, 'bread')).toBe(0)
  })

  it('Wheat harvest: a farmer working a field for its recipe time adds 3 wheat', () => {
    const t = town()
    const field = staffed(t, 'wheatField', 30, 30)
    run(t.sim, RECIPES.wheat.ticks + TICK_HZ * 4)
    expect(countItem(field.out, 'wheat')).toBe(3)
    expect(field.today).toBe(3)
  })

  it('a full output pauses the recipe, keeping its progress', () => {
    const t = town()
    const field = staffed(t, 'wheatField', 30, 30)
    for (let i = 0; i < field.out.length; i++) field.out[i] = { item: 'wheat', qty: TUNING.stackSize }
    run(t.sim, RECIPES.wheat.ticks * 2)
    expect(recipeProblem(t.s, field)).toMatch(/Output full/)
  })

  it('Choosing a recipe: switching a bakery to apple pie makes pies and asks for apples and wheat', () => {
    const t = town()
    const bakery = staffed(t, 'bakery', 30, 30)
    expect(rejection(exec(t.sim, { type: 'setRecipe', playerId: P, buildingId: bakery.id, recipe: 'applePie' }))).toBeUndefined()
    addItem(bakery.storage, 'apple', 2)
    addItem(bakery.storage, 'wheat', 1)
    run(t.sim, RECIPES.applePie.ticks + TICK_HZ * 3)
    expect(countItem(bakery.out, 'applePie')).toBe(1)
    makeBuilding(t.s, 'crate', 40, 40).storage[0] = { item: 'apple', qty: 30 }
    updateDeliveries(t.s)
    expect(t.s.deliveries.filter((d) => d.to === bakery.id).map((d) => d.item).sort()).toEqual(['apple', 'wheat'])
  })

  it('Apple pie locked: below Nature tier 6 the bakery offers only bread', () => {
    const t = town(false)
    const bakery = makeBuilding(t.s, 'bakery', 30, 30)
    expect(rejection(exec(t.sim, { type: 'setRecipe', playerId: P, buildingId: bakery.id, recipe: 'applePie' }))).toMatch(/Nature tier 6/)
    t.s.progress.best.nature = TIER_THRESHOLDS[5]
    expect(rejection(exec(t.sim, { type: 'setRecipe', playerId: P, buildingId: bakery.id, recipe: 'applePie' }))).toBeUndefined()
  })

  it('refuses a recipe the building can’t make', () => {
    const t = town()
    const bakery = makeBuilding(t.s, 'bakery', 30, 30)
    expect(rejection(exec(t.sim, { type: 'setRecipe', playerId: P, buildingId: bakery.id, recipe: 'lantern' }))).toMatch(/can’t make|can't make/)
  })

  it('Lanterns: a workshop holding 2 planks and 2 stone with a crafter on duty makes a lantern', () => {
    const t = town()
    const shop = staffed(t, 'craftWorkshop', 30, 30)
    addItem(shop.storage, 'plank', 2)
    addItem(shop.storage, 'stone', 2)
    run(t.sim, RECIPES.lantern.ticks + TICK_HZ * 3)
    expect(countItem(shop.out, 'lantern')).toBe(1)
  })
})

describe('recipe workplaces hire and are supplied (task 2.2)', () => {
  it('Bakery wants wheat: a staffed bakery holding 4 wheat asks for 16 more when the town stores wheat', () => {
    const t = town()
    const bakery = staffed(t, 'bakery', 30, 30)
    addItem(bakery.storage, 'wheat', 4)
    makeBuilding(t.s, 'crate', 40, 40).storage[0] = { item: 'wheat', qty: 40 }
    updateDeliveries(t.s)
    expect(t.s.deliveries.filter((d) => d.to === bakery.id).map((d) => [d.item, d.qty])).toEqual([['wheat', 16]])
  })

  it('Switching recipe: a workshop moving from lanterns to flower pots asks for stone and saplings, not planks', () => {
    const t = town()
    const shop = staffed(t, 'craftWorkshop', 30, 30)
    exec(t.sim, { type: 'setRecipe', playerId: P, buildingId: shop.id, recipe: 'flowerPot' })
    makeBuilding(t.s, 'crate', 40, 40).storage[0] = { item: 'plank', qty: 40 }
    updateDeliveries(t.s)
    expect(t.s.deliveries.filter((d) => d.to === shop.id).map((d) => d.item).sort()).toEqual(['sapling', 'stone'])
  })

  it('Bread to storage: a bakery holding 10 bread asks for it to be stored', () => {
    const t = town()
    const bakery = staffed(t, 'bakery', 30, 30)
    makeBuilding(t.s, 'crate', 40, 40)
    addItem(bakery.out, 'bread', TUNING.recipeStoreAt)
    updateDeliveries(t.s)
    expect(t.s.deliveries.filter((d) => d.from === bakery.id).map((d) => [d.item, d.qty])).toEqual([['bread', TUNING.recipeStoreAt]])
  })

  it('inputs left from an old recipe are handed back to storage', () => {
    const t = town()
    const bakery = staffed(t, 'bakery', 30, 30)
    makeBuilding(t.s, 'crate', 40, 40)
    exec(t.sim, { type: 'setRecipe', playerId: P, buildingId: bakery.id, recipe: 'applePie' })
    addItem(bakery.storage, 'wheat', 3) // still an apple-pie input: stays
    bakery.recipe = 'bread'
    addItem(bakery.storage, 'apple', 3) // not a bread input: goes back
    updateDeliveries(t.s)
    expect(t.s.deliveries.filter((d) => d.from === bakery.id).map((d) => d.item)).toEqual(['apple'])
  })

  it('Wheat to the bakery: a courier carries the field’s wheat to the bakery, and the bakery bakes', () => {
    const t = town()
    const field = makeBuilding(t.s, 'wheatField', 20, 30)
    field.staffLimit = 0
    addItem(field.out, 'wheat', 12)
    const bakery = staffed(t, 'bakery', 34, 30)
    const post = makeBuilding(t.s, 'courierPost', 27, 36)
    hire(t.sim, addResident(t.s, 28, 39), post.id)
    run(t.sim, 60 * TICK_HZ)
    expect(countItem(field.out, 'wheat')).toBeLessThan(12)
    expect(t.s.notebook.stats['made:bread'] ?? 0).toBeGreaterThan(0)
    expect(bakery.today).toBeGreaterThan(0)
  }, 30_000)

  it('a field hires one farmer on its own', () => {
    const t = town()
    const field = makeBuilding(t.s, 'wheatField', 30, 30)
    addResident(t.s, 25, 25)
    run(t.sim, 40 * TICK_HZ)
    expect(field.staff).toHaveLength(1)
  })
})
