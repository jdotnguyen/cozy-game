import { describe, expect, it } from 'vitest'
import { serialize } from '../index'
import { exec, makeSim, P, rejection } from '../testing'
import { DECOR_SETS, setPieces } from '../decor'
import type { AbilityId } from '../types'
import { areaBordersOwned, buyableAreas, landPrice } from './land'
import { hasAbility, unlockedDecorSets } from './progression'

const ALL_ABILITIES: AbilityId[] = ['fasterPaths', 'manageAnywhere', 'plantingBrush', 'autoPickup', 'copyBuilding', 'quickTravel']

describe('land ownership', () => {
  it('starts with only the 2x2 starting claim owned, containing spawn', () => {
    const s = makeSim().getState()
    expect(s.land.owned.filter(Boolean).length).toBe(4)
    const a = Math.floor(s.map.spawnZ / 16) * s.land.cols + Math.floor(s.map.spawnX / 16)
    // spawn sits on the corner shared by the four owned areas
    const near = [a, a - 1, a - s.land.cols, a - s.land.cols - 1].filter((i) => s.land.owned[i])
    expect(near.length).toBeGreaterThan(0)
  })

  it('buys an adjacent area when coins suffice', () => {
    const sim = makeSim()
    const s = sim.getState()
    s.coins = 500
    const area = buyableAreas(s)[0] as number
    const price = landPrice(s)
    const ev = exec(sim, { type: 'buyArea', playerId: P, area })
    expect(rejection(ev)).toBeUndefined()
    expect(s.land.owned[area]).toBe(true)
    expect(s.coins).toBe(500 - price)
    expect(landPrice(s)).toBeGreaterThan(price)
  })

  it('refuses when coins are short, showing the shortfall, and changes nothing', () => {
    const sim = makeSim()
    const s = sim.getState()
    s.coins = 5
    const before = serialize(s)
    const area = buyableAreas(s)[0] as number
    const ev = exec(sim, { type: 'buyArea', playerId: P, area })
    expect(rejection(ev)).toMatch(/Not enough coins: costs \d+, you need \d+ more/)
    expect(s.land.owned[area]).toBe(false)
    expect(s.coins).toBe(5)
    expect({ ...JSON.parse(serialize(s)), tick: 0 }).toEqual({ ...JSON.parse(before), tick: 0 })
  })

  it('refuses a non-adjacent area', () => {
    const sim = makeSim()
    const s = sim.getState()
    s.coins = 1000
    const far = s.land.owned.findIndex((o, i) => !o && !areaBordersOwned(s, i))
    expect(far).toBeGreaterThanOrEqual(0)
    expect(rejection(exec(sim, { type: 'buyArea', playerId: P, area: far }))).toMatch(/next to land you own/)
  })

  it('everything-unlocked owns every area and offers no purchases', () => {
    const s = makeSim('SANDBOX', { everythingUnlocked: true }).getState()
    expect(s.land.owned.every(Boolean)).toBe(true)
    expect(buyableAreas(s)).toEqual([])
  })
})

describe('everything unlocked (task 3.5)', () => {
  it('Sandbox abilities: every decoration set is in the build menu and every tier ability works from the start', () => {
    const sim = makeSim('SANDBOX-ABILITIES', { everythingUnlocked: true })
    const s = sim.getState()
    expect(unlockedDecorSets(s)).toEqual(Object.keys(DECOR_SETS))
    for (const id of ALL_ABILITIES) expect(hasAbility(s, id), id).toBe(true)
    // Quick travel works on day one.
    const p = s.players[P]!
    p.x = 3.5
    p.z = 3.5
    expect(rejection(exec(sim, { type: 'travelToSquare', playerId: P }))).toBeUndefined()
    expect(Math.hypot(p.x - 3.5, p.z - 3.5)).toBeGreaterThan(10)
    // A tier-5 set can be placed at once.
    s.coins = 100
    const piece = setPieces('campsite')[1]!
    let placed = false
    for (let r = 3; r < 12 && !placed; r++) placed = !rejection(exec(sim, { type: 'placeDecoration', playerId: P, decor: piece, x: s.map.spawnX + r, z: s.map.spawnZ - r, rot: 0 }))
    expect(placed).toBe(true)
  })

  it('bars and the town level still rise and celebrate in sandbox', () => {
    const sim = makeSim('SANDBOX-BARS', { everythingUnlocked: true })
    const s = sim.getState()
    const before = s.progress.best.culture
    s.notebook.stats['crafted'] = 10
    sim.drainEvents()
    for (let i = 0; i < 21; i++) sim.tick()
    expect(s.progress.best.culture).toBeGreaterThan(before)
    expect(sim.drainEvents().some((e) => e.type === 'tierReached' && e.bar === 'culture')).toBe(true)
  })
})
