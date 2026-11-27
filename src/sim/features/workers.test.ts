import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { countItem } from '../inventory'
import { exec, makeSim, P, player, rejection, run } from '../testing'
import { TUNING } from '../tuning'
import type { BuildingEntity, GameState, ResidentEntity, TreeEntity } from '../types'
import { addEntity, distanceToEntity, newId } from '../world'
import { DAILY_ACTION_CAP, residents, spawnResident } from './workers'

const ctx = { emit: () => {} }

/** A blank, fully owned and walkable test town (no generated trees/rocks). */
function blankSim() {
  const sim = makeSim('WORKERS', { size: 'small', everythingUnlocked: true })
  const s = sim.getState()
  s.entities = {}
  s.map.occupant.fill('')
  s.map.terrain.fill(0)
  s.map.floor.fill(0)
  s.unlockedJobs = [] // land is all owned, but jobs still have to be taught
  const p = player(s)
  p.x = 30.5
  p.z = 30.5
  return { sim, s, p }
}

function tree(s: GameState, x: number, z: number): TreeEntity {
  return addEntity<TreeEntity>(s, { id: newId(s), kind: 'tree', x, z, stage: 'tree', hp: TUNING.chopsPerTree, grow: 0, growTotal: 0, planted: false, variant: 0 })
}

function resident(s: GameState, x = 32.5, z = 30.5): ResidentEntity {
  const cottage = makeBuilding(s, 'cottage', 40, 40)
  const r = spawnResident(s, cottage, ctx)
  r.x = x
  r.z = z
  r.task = { t: 'idle', reason: '', wait: 1 }
  return r
}

describe('cottages bring residents', () => {
  it('completing a cottage creates a named townsperson who walks in from the map edge', () => {
    const { sim, s } = blankSim()
    const cottage = makeBuilding(s, 'cottage', 20, 20)
    sim.drainEvents()
    run(sim, 1)
    const rs = residents(s)
    expect(rs).toHaveLength(1)
    const r = rs[0]!
    expect(r.name).toBeTruthy()
    expect(r.character).toMatch(/^character/)
    expect(['hummer', 'waver', 'napper', 'headCarrier']).toContain(r.quirk)
    expect(cottage.residentId).toBe(r.id)
    // spawned at an edge, walking in
    const atEdge = r.x < 2 || r.z < 2 || r.x > s.map.w - 2 || r.z > s.map.h - 2
    expect(atEdge).toBe(true)
    expect(r.task.t).toBe('walk')
    expect(sim.drainEvents().some((e) => e.type === 'residentArrived')).toBe(true)
    run(sim, 20 * 30)
    expect(Math.hypot(r.x - 21.5, r.z - 21.5)).toBeLessThan(4)
  })
})

describe('learning by watching', () => {
  it('after enough chops in view, offers to take the job; E accepts', () => {
    const { sim, s, p } = blankSim()
    const r = resident(s)
    for (let i = 0; i < TUNING.demonstrationsToLearn.chopper; i++) {
      const t = tree(s, 31 + i * 2, 29)
      t.hp = 1
      p.x = t.x - 0.5
      p.z = t.z + 0.5
      p.cooldown = 0
      exec(sim, { type: 'interact', playerId: P, targetId: t.id })
    }
    expect(r.offer).toBe('chopper')
    p.x = r.x - 0.8
    p.z = r.z
    p.cooldown = 0
    exec(sim, { type: 'interact', playerId: P, targetId: r.id })
    expect(r.job?.kind).toBe('chopper')
    expect(r.offer).toBeNull()
    expect(s.unlockedJobs).toContain('chopper')
  })

  it('declining keeps the job learnable later', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    r.offer = 'chopper'
    r.demos.chopper = 3
    exec(sim, { type: 'declineOffer', playerId: P, residentId: r.id })
    expect(r.offer).toBeNull()
    expect(r.job).toBeNull()
    expect(r.demos.chopper).toBe(0)
    expect(s.unlockedJobs).not.toContain('chopper')
  })

  it('once learned, a second resident can be assigned directly without a demonstration', () => {
    const { sim, s } = blankSim()
    const r1 = resident(s)
    const r2 = resident(s, 34.5, 30.5)
    expect(rejection(exec(sim, { type: 'assignJob', playerId: P, residentId: r2.id, job: 'chopper' }))).toMatch(/Show someone/)
    r1.offer = 'chopper'
    exec(sim, { type: 'acceptOffer', playerId: P, residentId: r1.id })
    exec(sim, { type: 'assignJob', playerId: P, residentId: r2.id, job: 'chopper' })
    expect(r2.job?.kind).toBe('chopper')
  })

  it('actions out of view do not count', () => {
    const { sim, s, p } = blankSim()
    const r = resident(s, 5.5, 5.5)
    for (let i = 0; i < 5; i++) {
      const t = tree(s, 40 + i * 2, 40)
      t.hp = 1
      p.x = t.x - 0.5
      p.z = t.z + 0.5
      p.cooldown = 0
      exec(sim, { type: 'interact', playerId: P, targetId: t.id })
    }
    expect(r.offer).toBeNull()
  })
})

describe('jobs', () => {
  it('a chopper idles with a reason when every tree is a stump, and resumes on regrowth', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    s.unlockedJobs.push('chopper')
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'chopper' })
    const t = tree(s, 33, 33)
    t.stage = 'stump'
    t.grow = 60
    t.growTotal = 60
    makeBuilding(s, 'crate', 28, 33)
    run(sim, 5)
    expect(r.task.t === 'idle' && r.task.reason).toMatch(/No trees/)
    run(sim, 120)
    expect(t.stage === 'stump' || t.hp < TUNING.chopsPerTree || r.task.t !== 'idle').toBe(true)
    run(sim, 20 * 20)
    expect(t.stage).toBe('stump') // chopped down again by the worker
    expect(s.notebook.stats['workerTreesFelled']).toBeGreaterThanOrEqual(1)
  })

  it('a chopper carries logs to the nearest crate', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    s.unlockedJobs.push('chopper')
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'chopper' })
    for (let i = 0; i < 5; i++) tree(s, 33 + (i % 3) * 2, 26 + Math.floor(i / 3) * 2)
    const crate = makeBuilding(s, 'crate', 28, 33)
    run(sim, 20 * 90)
    expect(countItem(crate.storage, 'log')).toBeGreaterThan(0)
  })

  it('a courier moves planks sawmill -> crate until the crate is full, then idles', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    s.unlockedJobs.push('courier')
    const mill = makeBuilding(s, 'sawmill', 30, 26)
    const crate = makeBuilding(s, 'crate', 36, 26)
    crate.storage = crate.storage.slice(0, 1) // a one-slot crate fills quickly
    mill.planksOut = 140
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'courier' })
    exec(sim, { type: 'setCourierRoute', playerId: P, residentId: r.id, from: mill.id, to: crate.id })
    run(sim, 20 * 120)
    expect(countItem(crate.storage, 'plank')).toBe(TUNING.stackSize)
    expect(r.task.t === 'idle' && r.task.reason).toMatch(/full|Nothing/)
  })

  it('a staffed stall sells what a courier delivers', () => {
    const { sim, s } = blankSim()
    const courier = resident(s)
    const keeper = resident(s, 33.5, 33.5)
    s.unlockedJobs.push('courier', 'stallKeeper')
    const mill = makeBuilding(s, 'sawmill', 30, 26)
    const stall = makeBuilding(s, 'marketStall', 36, 30) as BuildingEntity
    mill.planksOut = 20
    exec(sim, { type: 'assignJob', playerId: P, residentId: keeper.id, job: 'stallKeeper' })
    exec(sim, { type: 'assignJob', playerId: P, residentId: courier.id, job: 'courier' })
    exec(sim, { type: 'setCourierRoute', playerId: P, residentId: courier.id, from: mill.id, to: stall.id })
    run(sim, 20 * 90)
    expect(stall.keeperId).toBe(keeper.id)
    expect(s.coins).toBeGreaterThanOrEqual(20 * 3)
  })

  it('a planter plants saplings from a crate on free grass in its area', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    s.unlockedJobs.push('planter')
    const crate = makeBuilding(s, 'crate', 28, 30)
    crate.storage[0] = { item: 'sapling', qty: 3 }
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'planter' })
    run(sim, 20 * 60)
    const planted = Object.values(s.entities).filter((e) => e.kind === 'tree' && e.planted)
    expect(planted.length).toBe(3)
  })

  it('re-routes when a building blocks its path', () => {
    const { sim, s } = blankSim()
    const r = resident(s, 20.5, 30.5)
    s.unlockedJobs.push('courier')
    const mill = makeBuilding(s, 'sawmill', 40, 30)
    const crate = makeBuilding(s, 'crate', 20, 33)
    mill.planksOut = 10
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'courier' })
    exec(sim, { type: 'setCourierRoute', playerId: P, residentId: r.id, from: mill.id, to: crate.id })
    run(sim, 10)
    expect(r.task.t).toBe('walk')
    // Drop a wall of cottages across the straight route.
    for (let z = 24; z <= 36; z += 3) makeBuilding(s, 'cottage', 29, z)
    run(sim, 20 * 60)
    expect(countItem(crate.storage, 'plank')).toBe(10)
    const blocked = Object.values(s.entities).some((e) => e.kind === 'building' && e.type === 'cottage' && Math.floor(r.x) >= e.x && Math.floor(r.x) < e.x + 3 && Math.floor(r.z) >= e.z && Math.floor(r.z) < e.z + 3)
    expect(blocked).toBe(false)
  })
})

describe('quirks', () => {
  it('a napping worker delivers the same daily output as one without a quirk', () => {
    function dayOutput(quirk: ResidentEntity['quirk']): number {
      const { sim, s } = blankSim()
      const r = resident(s, 33.5, 28.5)
      r.quirk = quirk
      s.unlockedJobs.push('courier')
      // Unlimited supply next to an always-empty sink: output limited only by the daily budget.
      const mill = makeBuilding(s, 'sawmill', 32, 26)
      const stall = makeBuilding(s, 'marketStall', 35, 26)
      exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'courier' })
      exec(sim, { type: 'setCourierRoute', playerId: P, residentId: r.id, from: mill.id, to: stall.id })
      for (let t = 0; t < TUNING.dayTicks - 2; t++) {
        mill.planksOut = 99
        stall.storage.fill(null) // stall keeps selling off
        sim.tick()
      }
      return s.notebook.stats['workerDeliveries'] ?? 0
    }
    const napper = dayOutput('napper')
    const plain = dayOutput('hummer')
    expect(napper).toBe(plain)
    expect(napper).toBeGreaterThan(0)
    expect(napper * 2).toBeLessThanOrEqual(DAILY_ACTION_CAP + 1)
  }, 60_000)
})

describe('jobs and routes stay sound when things change', () => {
  it('a new kind of job starts empty-handed: the old load is put down, not lost', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    s.unlockedJobs.push('chopper', 'planter')
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'chopper' })
    r.carrying = { item: 'log', qty: 12 }
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'planter' })
    expect(r.carrying).toBeNull()
    const logs = Object.values(s.entities).filter((e) => e.kind === 'pile' && e.item === 'log')
    expect(logs.reduce((n, e) => n + (e.kind === 'pile' ? e.qty : 0), 0)).toBe(12)
  })

  it('a courier whose destination no longer takes deliveries puts its load down and says why', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    s.unlockedJobs.push('courier')
    const mill = makeBuilding(s, 'sawmill', 30, 26)
    const cottage = makeBuilding(s, 'cottage', 36, 26) // e.g. the route's blueprint just finished
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'courier' })
    r.job!.from = mill.id
    r.job!.to = cottage.id
    r.carrying = { item: 'plank', qty: 4 }
    r.task = { t: 'idle', reason: '', wait: 1 }
    run(sim, 3)
    expect(r.carrying).toBeNull()
    expect(r.task.t === 'idle' && r.task.reason).toMatch(/no longer takes deliveries/)
    expect(Object.values(s.entities).some((e) => e.kind === 'pile' && e.item === 'plank' && e.qty === 4)).toBe(true)
  })

  it('a worker never acts on something out of reach', () => {
    const { sim, s } = blankSim()
    const r = resident(s)
    const far = tree(s, 50, 50)
    r.job = { kind: 'chopper', area: [], from: null, to: null, stallId: null }
    r.task = { t: 'act', targetId: far.id, tile: 0, ticks: 1, action: 'chop' }
    run(sim, 1)
    expect(far.hp).toBe(TUNING.chopsPerTree)
  })

  it('a courier follows a building that is moved while it walks there, and delivers in reach', () => {
    const { sim, s } = blankSim()
    const r = resident(s, 20.5, 30.5)
    s.unlockedJobs.push('courier')
    const mill = makeBuilding(s, 'sawmill', 22, 26)
    const crate = makeBuilding(s, 'crate', 36, 30)
    mill.planksOut = 6
    exec(sim, { type: 'assignJob', playerId: P, residentId: r.id, job: 'courier' })
    exec(sim, { type: 'setCourierRoute', playerId: P, residentId: r.id, from: mill.id, to: crate.id })
    let moved = false
    for (let i = 0; i < 20 * 60 && countItem(crate.storage, 'plank') === 0; i++) {
      run(sim, 1)
      if (!moved && r.carrying && r.task.t === 'walk') {
        expect(rejection(exec(sim, { type: 'moveBuilding', playerId: P, id: crate.id, x: 24, z: 36, rot: 0 }))).toBeUndefined()
        moved = true
      }
    }
    expect(moved).toBe(true)
    expect(countItem(crate.storage, 'plank')).toBe(6)
    expect(distanceToEntity(crate, r.x, r.z)).toBeLessThanOrEqual(TUNING.interactReach)
  })
})
