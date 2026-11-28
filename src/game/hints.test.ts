import { describe, expect, it } from 'vitest'
import '../sim'
import { makeBuilding } from '../sim/construct'
import { addItem } from '../sim/inventory'
import { addResident, atTime, blankTown, exec, makeSim, P, player, run } from '../sim/testing'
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
    expect(hintFor(s, p, stall)!.actions).toEqual([{ key: '1–8', text: 'Pick something to sell' }, { key: 'F', text: 'Manage' }])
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

describe('business cards', () => {
  function card(setup: (s: ReturnType<typeof blankTown>) => string) {
    const t = blankTown('CARD')
    atTime(t.s, 0.35)
    const id = setup(t)
    return hintFor(t.s, t.p, t.s.entities[id]!)!
  }

  it('an unstaffed sawmill with logs says to stay and saw, and offers F to manage', () => {
    const h = card(({ s }) => {
      const mill = makeBuilding(s, 'sawmill', 20, 20)
      mill.logsIn = 5
      return mill.id
    })
    expect(h.workplace?.staff).toEqual([])
    expect(h.workplace?.problem).toMatch(/Stay here to saw, or hire a sawyer/)
    expect(h.actions).toContainEqual({ key: 'F', text: 'Manage' })
  })

  it('a staffed sawmill shows its sawyer and the planks sawn today', () => {
    const h = card(({ sim, s }) => {
      const mill = makeBuilding(s, 'sawmill', 20, 20)
      const r = addResident(s, 21, 23)
      exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId: mill.id })
      mill.today = 14
      return mill.id
    })
    expect(h.title).toBe('Sawmill')
    expect(h.workplace?.staff.map((r) => r.name)).toHaveLength(1)
    expect([h.workplace?.today, h.workplace?.figure]).toEqual([14, 'planks sawn'])
  })

  it('a hut with a full store says so', () => {
    const h = card(({ s }) => {
      const hut = makeBuilding(s, 'foresterHut', 20, 20)
      addItem(hut.out, 'log', TUNING.hutOutSlots * TUNING.stackSize)
      return hut.id
    })
    expect(h.workplace?.problem).toBe('Output full: build a crate')
  })

  it('an unstaffed courier post needs staff', () => {
    const h = card(({ s }) => makeBuilding(s, 'courierPost', 20, 20).id)
    expect(h.workplace?.problem).toBe('Needs staff')
  })
})

describe('item pop-ups', () => {
  it('reports what changed: logs out, planks in, coins earned', () => {
    const before = new Map([['log', 8], ['coins', 0]])
    const after = new Map([['plank', 6], ['log', 5], ['coins', 12]])
    expect(holdingChanges(before, after).sort()).toEqual([['coins', 12], ['log', -3], ['plank', 6]])
  })
})
