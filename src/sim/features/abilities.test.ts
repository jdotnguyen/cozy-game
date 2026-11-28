// Tier-2 abilities that live in the sim (town-progression spec; design.md, Decision 9; task 3.4).
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { countItem } from '../inventory'
import { blankTown, exec, P, rejection, run } from '../testing'
import { TUNING } from '../tuning'
import { Floor, Terrain, type Bar, type GameState } from '../types'
import { tileIndex, tileSpeed } from '../world'
import { QUICK_TRAVEL_LOCKED } from './movement'
import { TIER_THRESHOLDS } from './progression'
import { dropPile } from './items'
import { PLANTING_BRUSH_LOCKED } from './trees'

/** A blank town that is not in sandbox, so abilities come only from tiers. */
function town() {
  const t = blankTown()
  t.s.settings.everythingUnlocked = false
  return t
}

const reachTier2 = (s: GameState, bar: Bar) => { s.progress.best[bar] = TIER_THRESHOLDS[1] }

describe('faster paths (Comfort tier 2)', () => {
  function walk(upgraded: boolean): number {
    const { sim, s, p } = town()
    for (let x = 0; x < s.map.w; x++) s.map.floor[tileIndex(s, x, 30)] = Floor.Path
    s.navVersion++
    if (upgraded) reachTier2(s, 'comfort')
    p.x = 5.5
    p.z = 30.5
    p.facing = 0
    // Screen right-and-down walks world +x: (1, -1) on screen.
    exec(sim, { type: 'setMoveInput', playerId: P, x: 1, y: -1 })
    run(sim, 20)
    return p.x - 5.5
  }

  it('Faster on paths: walking on a path is faster than before', () => {
    const before = walk(false)
    const after = walk(true)
    expect(after).toBeGreaterThan(before)
    expect(after / before).toBeCloseTo(TUNING.pathSpeedMultiplierUpgraded / TUNING.pathSpeedMultiplier, 1)
  })

  it('applies to the road and to residents (they share tileSpeed), and not to grass', () => {
    const { s } = town()
    s.map.floor[tileIndex(s, 1, 1)] = Floor.Road
    expect(tileSpeed(s, 1, 1)).toBe(TUNING.pathSpeedMultiplier)
    reachTier2(s, 'comfort')
    expect(tileSpeed(s, 1, 1)).toBe(TUNING.pathSpeedMultiplierUpgraded)
    expect(tileSpeed(s, 2, 2)).toBe(1)
  })
})

describe('planting brush (Nature tier 2)', () => {
  it('Plant a row: 5 saplings on 5 free grass tiles make 5 young trees and leave the backpack', () => {
    const { sim, s, p } = town()
    reachTier2(s, 'nature')
    p.backpack[0] = { item: 'sapling', qty: 5 }
    const tiles = [0, 1, 2, 3, 4].map((k) => tileIndex(s, 20 + k, 20))
    expect(rejection(exec(sim, { type: 'plantSaplings', playerId: P, tiles }))).toBeUndefined()
    for (const i of tiles) {
      const e = s.entities[s.map.occupant[i] as string]
      expect(e?.kind === 'tree' && e.stage).toBe('sapling')
    }
    expect(countItem(p.backpack, 'sapling')).toBe(0)
  })

  it('skips tiles it can’t plant (water, floors, buildings, unowned) and keeps those saplings', () => {
    const { sim, s, p } = town()
    reachTier2(s, 'nature')
    p.backpack[0] = { item: 'sapling', qty: 6 }
    s.map.terrain[tileIndex(s, 21, 20)] = Terrain.Water
    s.map.floor[tileIndex(s, 22, 20)] = Floor.Path
    makeBuilding(s, 'crate', 23, 20)
    s.land.owned[s.land.cols * 1 + 2] = false // the area holding (33, 20): areas are 16 wide
    const tiles = [...[0, 1, 2, 3, 4].map((k) => tileIndex(s, 20 + k, 20)), tileIndex(s, 33, 20)]
    expect(rejection(exec(sim, { type: 'plantSaplings', playerId: P, tiles }))).toBeUndefined()
    const planted = tiles.filter((i) => s.entities[s.map.occupant[i] as string]?.kind === 'tree')
    expect(planted).toEqual([tileIndex(s, 20, 20), tileIndex(s, 24, 20)])
    expect(countItem(p.backpack, 'sapling')).toBe(4)
  })

  it('plants only as many as the backpack holds', () => {
    const { sim, s, p } = town()
    reachTier2(s, 'nature')
    p.backpack[0] = { item: 'sapling', qty: 2 }
    const tiles = [0, 1, 2, 3].map((k) => tileIndex(s, 20 + k, 22))
    exec(sim, { type: 'plantSaplings', playerId: P, tiles })
    expect(tiles.filter((i) => s.map.occupant[i]).length).toBe(2)
    expect(countItem(p.backpack, 'sapling')).toBe(0)
  })

  it('is refused below Nature tier 2, changing nothing', () => {
    const { sim, s, p } = town()
    p.backpack[0] = { item: 'sapling', qty: 5 }
    expect(rejection(exec(sim, { type: 'plantSaplings', playerId: P, tiles: [tileIndex(s, 20, 20)] }))).toBe(PLANTING_BRUSH_LOCKED)
    expect(PLANTING_BRUSH_LOCKED).toBe('The planting brush unlocks at Nature tier 2')
    expect(s.map.occupant[tileIndex(s, 20, 20)]).toBe('')
    expect(countItem(p.backpack, 'sapling')).toBe(5)
  })
})

describe('auto-pickup (Industry tier 2)', () => {
  function walkOverLogs(unlocked: boolean) {
    const { sim, s, p } = town()
    if (unlocked) reachTier2(s, 'industry')
    p.x = 10.5
    p.z = 10.5
    dropPile(s, 12.5, 10.5, 'log', 3)
    exec(sim, { type: 'setMoveInput', playerId: P, x: 1, y: -1 }) // world +x
    run(sim, 20)
    return { s, p }
  }

  it('Walk over logs: a pile of 3 logs moves to the backpack', () => {
    const { s, p } = walkOverLogs(true)
    expect(countItem(p.backpack, 'log')).toBe(3)
    expect(Object.values(s.entities).some((e) => e.kind === 'pile')).toBe(false)
    expect(s.notebook.stats['picked:log']).toBe(3)
  })

  it('a stack dropped with X while walking stays dropped, until the player steps away and comes back', () => {
    const { sim, s, p } = town()
    reachTier2(s, 'industry')
    p.x = 10.5
    p.z = 10.5
    p.backpack[0] = { item: 'log', qty: 20 }
    exec(sim, { type: 'setMoveInput', playerId: P, x: 1, y: -1 }) // walking world +x
    run(sim, 4)
    exec(sim, { type: 'dropStack', playerId: P, slot: 0 }) // lands just ahead, in the path
    run(sim, 20)
    expect(countItem(p.backpack, 'log')).toBe(0)
    const pile = Object.values(s.entities).find((e) => e.kind === 'pile')
    expect(pile).toBeDefined()
    // Turn round and walk back over it: now it is picked up.
    exec(sim, { type: 'setMoveInput', playerId: P, x: -1, y: 1 })
    run(sim, 40)
    expect(countItem(p.backpack, 'log')).toBe(20)
  })

  it('doesn’t happen below Industry tier 2', () => {
    const { s, p } = walkOverLogs(false)
    expect(countItem(p.backpack, 'log')).toBe(0)
    expect(Object.values(s.entities).some((e) => e.kind === 'pile')).toBe(true)
  })

  it('leaves the pile, quietly, when the backpack has no room', () => {
    const { sim, s, p } = town()
    reachTier2(s, 'industry')
    for (let i = 0; i < p.backpack.length; i++) p.backpack[i] = { item: 'stone', qty: 99 }
    p.x = 10.5
    p.z = 10.5
    dropPile(s, 12.5, 10.5, 'log', 3)
    sim.drainEvents()
    exec(sim, { type: 'setMoveInput', playerId: P, x: 1, y: -1 })
    run(sim, 20)
    expect(Object.values(s.entities).some((e) => e.kind === 'pile')).toBe(true)
    expect(sim.drainEvents().some((e) => e.type === 'notice')).toBe(false)
  })
})

describe('quick travel (Tourism tier 2)', () => {
  function withSquare() {
    const t = town()
    const sq = makeBuilding(t.s, 'townSquare', 30, 30)
    t.s.town.squareId = sq.id
    return { ...t, sq }
  }

  it('Home in one step: H far from the square puts the mayor on it', () => {
    const { sim, s, p, sq } = withSquare()
    reachTier2(s, 'tourism')
    p.x = 2.5
    p.z = 2.5
    expect(rejection(exec(sim, { type: 'travelToSquare', playerId: P }))).toBeUndefined()
    expect(p.x >= sq.x && p.x <= sq.x + sq.w && p.z >= sq.z && p.z <= sq.z + sq.d).toBe(true)
  })

  it('is refused below Tourism tier 2, and the mayor stays put', () => {
    const { sim, p } = withSquare()
    p.x = 2.5
    p.z = 2.5
    expect(rejection(exec(sim, { type: 'travelToSquare', playerId: P }))).toBe(QUICK_TRAVEL_LOCKED)
    expect(QUICK_TRAVEL_LOCKED).toBe('Quick travel unlocks at Tourism tier 2')
    expect([p.x, p.z]).toEqual([2.5, 2.5])
  })
})
