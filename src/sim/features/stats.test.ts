// Activity counters the town bars read (design.md, Decision 1): each rises from its action and never falls.
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { blankTown, ctx, exec, P, rejection, run } from '../testing'
import { TUNING } from '../tuning'
import { Floor } from '../types'
import { tileIndex } from '../world'
import { sellAt } from './economy'

describe('activity counters', () => {
  it('sawn:plank rises as the sawmill saws', () => {
    const { sim, s, p } = blankTown()
    const mill = makeBuilding(s, 'sawmill', 10, 10)
    mill.logsIn = 3
    p.x = 9.5 // standing beside it, so it saws
    p.z = 10.5
    run(sim, TUNING.sawmillTicksPerLog * 3 + 5)
    expect(s.notebook.stats['sawn:plank']).toBe(3 * TUNING.planksPerLog)
    // Taking the planks out doesn't lower it.
    mill.planksOut = 0
    run(sim, 5)
    expect(s.notebook.stats['sawn:plank']).toBe(3 * TUNING.planksPerLog)
  }, 30_000)

  it('planted:tree rises when the mayor plants a sapling, and stays when the tree is felled', () => {
    const { sim, s, p } = blankTown()
    p.x = 20.5
    p.z = 20.5
    p.facing = 0 // facing +Z: plants on (20, 21)
    p.backpack[0] = { item: 'sapling', qty: 2 }
    p.activeSlot = 0
    expect(rejection(exec(sim, { type: 'interact', playerId: P }))).toBeUndefined()
    expect(s.notebook.stats['planted:tree']).toBe(1)
    const id = s.map.occupant[tileIndex(s, 20, 21)] as string
    delete s.entities[id]
    s.map.occupant[tileIndex(s, 20, 21)] = ''
    run(sim, 2)
    expect(s.notebook.stats['planted:tree']).toBe(1)
  })

  it('earned:sales counts coins from the mayor’s and a keeper’s sales, but not other income', () => {
    const { sim, s, p } = blankTown()
    const stall = makeBuilding(s, 'marketStall', 10, 10)
    p.x = 9.5
    p.z = 10.5
    p.backpack[0] = { item: 'plank', qty: 10 }
    p.activeSlot = 0
    expect(rejection(exec(sim, { type: 'interact', playerId: P, targetId: stall.id }))).toBeUndefined()
    expect(s.notebook.stats['earned:sales']).toBe(10 * 3)
    // The keeper's sales use the same path.
    sellAt(s, stall, 'log', 5, ctx)
    expect(s.notebook.stats['earned:sales']).toBe(30 + 5)
    // Spending and Notebook rewards don't change it.
    s.coins = 0
    run(sim, 2)
    expect(s.notebook.stats['earned:sales']).toBe(35)
  })

  it('painted:path and painted:flowerbed count tiles painted, net of removals, so the paint goals can’t be farmed', () => {
    const { sim, s, p } = blankTown()
    p.backpack[0] = { item: 'stone', qty: 10 }
    p.backpack[1] = { item: 'plank', qty: 10 }
    p.backpack[2] = { item: 'sapling', qty: 10 }
    const paths = [tileIndex(s, 20, 20), tileIndex(s, 21, 20), tileIndex(s, 22, 20)]
    const beds = [tileIndex(s, 20, 22), tileIndex(s, 21, 22)]
    expect(rejection(exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles: paths }))).toBeUndefined()
    expect(rejection(exec(sim, { type: 'paintFloor', playerId: P, floor: 'flowerbed', tiles: beds }))).toBeUndefined()
    expect(s.notebook.stats['painted:path']).toBe(3)
    expect(s.notebook.stats['painted:flowerbed']).toBe(2)
    expect(rejection(exec(sim, { type: 'paintFloor', playerId: P, floor: 'none', tiles: [...paths, ...beds] }))).toBeUndefined()
    expect(s.map.floor[paths[0]!]).toBe(Floor.None)
    expect(s.notebook.stats['painted:path']).toBe(0)
    expect(s.notebook.stats['painted:flowerbed']).toBe(0)
    // Painting an already-painted tile again doesn't count it twice.
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles: paths })
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles: paths })
    expect(s.notebook.stats['painted:path']).toBe(3)
  })
})
