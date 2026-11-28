// Workplaces spec: staff slots and limits, demand, vacancies, hiring, morning rebalancing and
// manual staffing.
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { addResident, addTree, atTime, blankTown, exec, P, rejection, run } from '../testing'
import { TUNING } from '../tuning'
import type { BuildingEntity, GameState } from '../types'
import { desiredStaff } from './workplaces'

const secs = (n: number) => n * 20
const vacanciesOf = (s: GameState, b: BuildingEntity) => s.vacancies.filter((v) => v.workplaceId === b.id)

/** A town at mid-morning with nothing in it. */
function town() {
  const t = blankTown('WORKPLACES')
  atTime(t.s, 0.35)
  return t
}

describe('slots and limits', () => {
  it('a new workplace has no staff, and its limit equals its slots', () => {
    const { s } = town()
    const hut = makeBuilding(s, 'foresterHut', 20, 20)
    expect(hut.staff).toEqual([])
    expect(hut.staffLimit).toBe(2)
  })

  it('lowering the limit releases the newest unpinned workers first, then pinned ones', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 20, 20)
    const [a, b, c] = [addResident(s, 22, 23), addResident(s, 23, 23), addResident(s, 24, 23)]
    exec(sim, { type: 'assignWorker', playerId: P, residentId: a.id, workplaceId: post.id }) // pinned
    exec(sim, { type: 'assignWorker', playerId: P, residentId: b.id, workplaceId: post.id })
    exec(sim, { type: 'assignWorker', playerId: P, residentId: c.id, workplaceId: post.id })
    b.pinned = false
    c.pinned = false
    exec(sim, { type: 'setStaffLimit', playerId: P, workplaceId: post.id, limit: 2 })
    expect(post.staff).toEqual([a.id, b.id]) // c was the newest unpinned
    exec(sim, { type: 'setStaffLimit', playerId: P, workplaceId: post.id, limit: 0 })
    expect(post.staff).toEqual([])
    expect([a, b, c].every((r) => r.workplaceId === null)).toBe(true)
  })

  it('rejects a limit outside 0..slots without changing anything', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 20, 20)
    expect(rejection(exec(sim, { type: 'setStaffLimit', playerId: P, workplaceId: hut.id, limit: 3 }))).toMatch(/between 0 and 2/)
    expect(hut.staffLimit).toBe(2)
  })
})

describe('demand and vacancies', () => {
  it('spike ignored: logs queued for a few seconds post no vacancy', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    mill.logsIn = 40
    for (let i = 0; i < secs(5); i++) {
      mill.logsIn = 40
      sim.tick()
    }
    mill.logsIn = 0
    run(sim, secs(60))
    expect(s.vacancies).toEqual([])
  })

  it('sustained workload: logs queued for longer than the window want a sawyer', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    for (let i = 0; i < secs(60); i++) {
      mill.logsIn = 40
      sim.tick()
    }
    expect(vacanciesOf(s, mill)).toHaveLength(1)
    expect(desiredStaff(mill)).toBe(1)
  })

  it('post and withdraw: a vacancy appears, then is withdrawn when demand falls before anyone is hired', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    mill.workload = 15
    run(sim, secs(1))
    expect(vacanciesOf(s, mill)).toHaveLength(1)
    mill.workload = 0
    run(sim, secs(1))
    expect(vacanciesOf(s, mill)).toHaveLength(0)
  })

  it('a forester’s hut wants staff for the mature trees in its radius', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    for (let i = 0; i < 8; i++) addTree(s, 26 + i, 26)
    addTree(s, 5, 5) // outside the radius
    run(sim, secs(90))
    expect(desiredStaff(hut)).toBe(2)
  })

  it('staff are never dismissed during the day because demand fell', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    const r = addResident(s, 25, 25)
    mill.workload = 15
    run(sim, secs(1))
    expect(r.workplaceId).toBe(mill.id)
    mill.workload = 0
    run(sim, secs(10))
    expect(r.workplaceId).toBe(mill.id)
  })
})

describe('hiring', () => {
  it('oldest first: the sawmill posted before the stall, so the one jobless resident takes the sawmill', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    const stall = makeBuilding(s, 'marketStall', 40, 20)
    mill.workload = 15
    run(sim, secs(1))
    stall.workload = 15
    run(sim, secs(1))
    expect(s.vacancies.map((v) => v.workplaceId)).toEqual([mill.id, stall.id])
    const r = addResident(s, 42, 24) // standing right next to the stall
    run(sim, secs(1))
    expect(r.workplaceId).toBe(mill.id)
    expect(vacanciesOf(s, stall)).toHaveLength(1)
  })

  it('distance does not decide who is hired: the longest-jobless resident takes the vacancy', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    const far = addResident(s, 55, 55)
    run(sim, 5)
    const near = addResident(s, 22, 23)
    mill.workload = 15
    run(sim, secs(1))
    expect(far.workplaceId).toBe(mill.id)
    expect(near.workplaceId).toBeNull()
  })

  it('nothing to fill: a jobless resident waits at the Town Square during the day', () => {
    const { sim, s } = town()
    const sq = makeBuilding(s, 'townSquare', 30, 30)
    s.town.squareId = sq.id
    const r = addResident(s, 10, 40)
    run(sim, secs(30))
    expect(r.workplaceId).toBeNull()
    expect(r.x >= sq.x && r.x <= sq.x + 3 && r.z >= sq.z && r.z <= sq.z + 3).toBe(true)
  })
})

describe('morning rebalancing', () => {
  /** Two foresters placed by the town, a cleared forest, and a sawmill that needs a sawyer. */
  function overnight(rebalance: boolean, pinned: boolean) {
    const t = town()
    const { s } = t
    s.settings.rules.morningRebalance = rebalance
    const hut = makeBuilding(s, 'foresterHut', 20, 20)
    const mill = makeBuilding(s, 'sawmill', 40, 40)
    const a = addResident(s, 22, 23)
    const b = addResident(s, 23, 23)
    hut.workload = 10
    t.sim.tick()
    atTime(s, 0.35)
    run(t.sim, secs(1))
    expect(hut.staff).toEqual([a.id, b.id])
    if (pinned) exec(t.sim, { type: 'setPinned', playerId: P, residentId: a.id, pinned: true })
    // Overnight the forest was cleared and logs piled up at the sawmill.
    atTime(s, TUNING.dawnAt - 0.001)
    hut.workload = 0
    mill.logsIn = 40
    mill.workload = 40
    run(t.sim, secs(1))
    return { ...t, hut, mill, a, b }
  }

  it('demand moved overnight: at dawn a forester leaves the hut and takes the sawmill’s vacancy', () => {
    const { hut, mill, a, b } = overnight(true, false)
    expect(mill.staff).toHaveLength(1)
    expect([a.workplaceId, b.workplaceId]).toContain(mill.id)
    expect(hut.staff.length).toBeLessThan(2)
  })

  it('pinned stays: a worker assigned by hand is never moved', () => {
    const { hut, a } = overnight(true, true)
    expect(a.workplaceId).toBe(hut.id)
  })

  it('switched off, nobody moves at dawn', () => {
    const { hut, a, b } = overnight(false, false)
    expect(hut.staff).toEqual([a.id, b.id])
  })
})

describe('manual staffing', () => {
  it('assigning a jobless resident pins them', () => {
    const { sim, s } = town()
    const stall = makeBuilding(s, 'marketStall', 20, 20)
    const r = addResident(s, 22, 23)
    exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId: stall.id })
    expect(r.workplaceId).toBe(stall.id)
    expect(r.pinned).toBe(true)
    expect(stall.staff).toEqual([r.id])
  })

  it('removing a worker makes them jobless, and they take the oldest open vacancy', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 20, 20)
    const mill = makeBuilding(s, 'sawmill', 40, 40)
    const r = addResident(s, 22, 23)
    exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId: hut.id })
    mill.workload = 15
    run(sim, secs(1))
    expect(vacanciesOf(s, mill)).toHaveLength(1)
    exec(sim, { type: 'removeWorker', playerId: P, residentId: r.id })
    expect(r.workplaceId).toBe(mill.id)
    expect(hut.staff).toEqual([])
  })

  it('a full workplace rejects another worker and nothing changes', () => {
    const { sim, s } = town()
    const stall = makeBuilding(s, 'marketStall', 20, 20)
    const a = addResident(s, 22, 23)
    const b = addResident(s, 23, 23)
    exec(sim, { type: 'assignWorker', playerId: P, residentId: a.id, workplaceId: stall.id })
    expect(rejection(exec(sim, { type: 'assignWorker', playerId: P, residentId: b.id, workplaceId: stall.id }))).toMatch(/full/)
    expect(stall.staff).toEqual([a.id])
    expect(b.workplaceId).toBeNull()
  })
})

describe('removing a worker', () => {
  it('sticks: they are not re-hired at the same workplace until the next morning', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    mill.logsIn = 20
    mill.workload = 20
    const r = addResident(s, 22, 23)
    expect(rejection(exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId: mill.id }))).toBeUndefined()
    expect(rejection(exec(sim, { type: 'removeWorker', playerId: P, residentId: r.id }))).toBeUndefined()
    run(sim, secs(5))
    expect(r.workplaceId).toBeNull()
    expect(vacanciesOf(s, mill)).toHaveLength(1)
    atTime(s, TUNING.dawnAt - 0.002)
    run(sim, secs(5))
    expect(r.workplaceId).toBe(mill.id)
  })
})
