import { describe, expect, it } from 'vitest'
import '../sim'
import { makeBuilding } from '../sim/construct'
import { addItem } from '../sim/inventory'
import { exec, makeSim, P, player, run } from '../sim/testing'
import { TUNING } from '../sim/tuning'
import { hintFor, holdingChanges } from './hints'

describe('interaction hints', () => {
  it('a sawmill says it takes logs, then that planks are ready to collect', () => {
    const sim = makeSim('HINT-1')
    const s = sim.getState()
    const p = player(s)
    const mill = makeBuilding(s, 'sawmill', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    addItem(p.backpack, 'log', 5)
    let h = hintFor(s, p, mill)!
    expect(h.title).toBe('Sawmill')
    expect(h.actions[0]).toEqual({ key: 'E', text: 'Load 5 logs' })
    expect(h.status).toBe('Idle: bring logs')

    exec(sim, { type: 'interact', playerId: P, targetId: mill.id })
    run(sim, TUNING.sawmillTicksPerLog + 1)
    h = hintFor(s, p, mill)!
    expect(h.actions[0]!.text).toBe(`Collect ${TUNING.planksPerLog} planks`)
    expect(h.status).toMatch(/^Sawing: 4 logs queued/)
  })

  it('the market stall names what E sells and for how much', () => {
    const sim = makeSim('HINT-2')
    const s = sim.getState()
    const p = player(s)
    const stall = makeBuilding(s, 'marketStall', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    expect(hintFor(s, p, stall)!.actions).toEqual([])
    addItem(p.backpack, 'plank', 10)
    p.activeSlot = 0
    expect(hintFor(s, p, stall)!.actions[0]).toEqual({ key: 'E', text: 'Sell 10 planks for 30 coins' })
  })

  it('holding a sapling with nothing in reach suggests planting', () => {
    const sim = makeSim('HINT-3')
    const s = sim.getState()
    const p = player(s)
    addItem(p.backpack, 'sapling', 1)
    p.activeSlot = 0
    expect(hintFor(s, p, null)?.actions[0]?.text).toMatch(/Plant/)
  })
})

describe('item pop-ups', () => {
  it('reports what changed: logs out, planks in, coins earned', () => {
    const before = new Map([['log', 8], ['coins', 0]])
    const after = new Map([['plank', 6], ['log', 5], ['coins', 12]])
    expect(holdingChanges(before, after).sort()).toEqual([['coins', 12], ['log', -3], ['plank', 6]])
  })
})
