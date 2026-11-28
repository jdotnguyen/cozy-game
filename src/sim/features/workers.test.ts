// Workers spec (arrival, daily routine, roles, quickest routes, quirks) and the wood-production
// and economy behaviour that workers drive.
import { VISITOR_MENU } from '../tuning'
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { addItem, countItem } from '../inventory'
import { addResident, addTree, atTime, blankTown, ctx, exec, makeSim, P, rejection, run } from '../testing'
import { isWorkday } from '../time'
import { TUNING } from '../tuning'
import { Terrain, type GameState, type PileEntity, type ResidentEntity } from '../types'
import { distanceToEntity, tileIndex } from '../world'
import { residents, spawnResident } from './workers'

const secs = (n: number) => n * 20

function town(seed = 'WORKERS') {
  const t = blankTown(seed)
  atTime(t.s, 0.35)
  return t
}

function hireAt(sim: ReturnType<typeof makeSim>, r: ResidentEntity, workplaceId: string) {
  expect(rejection(exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId }))).toBeUndefined()
}

const piles = (s: GameState, item: string) =>
  Object.values(s.entities).filter((e): e is PileEntity => e.kind === 'pile' && e.item === item).reduce((n, e) => n + e.qty, 0)

describe('homes bring residents along the road', () => {
  it('move-in: a completed cottage brings a named resident who walks in from the road’s entry', () => {
    const sim = makeSim('ARRIVAL')
    const s = sim.getState()
    const entry = s.town.roadEntry!
    const home = makeBuilding(s, 'cottage', s.map.spawnX + 3, s.map.spawnZ - 5)
    sim.tick()
    const r = residents(s)[0]!
    expect(r.name).toBeTruthy()
    expect(r.homeId).toBe(home.id)
    expect(home.homeOf).toEqual([r.id])
    expect([Math.floor(r.x), Math.floor(r.z)]).toEqual([entry % s.map.w, Math.floor(entry / s.map.w)])
    // They reach their home first (a jobless resident then heads for the square).
    let closest = Infinity
    for (let i = 0; i < secs(120); i++) {
      sim.tick()
      closest = Math.min(closest, distanceToEntity(home, r.x, r.z))
    }
    expect(closest).toBeLessThan(1.5)
  }, 30_000)

  it('a townhouse brings two residents who both live there', () => {
    const { sim, s } = town()
    const th = makeBuilding(s, 'townhouse', 20, 20)
    sim.tick()
    expect(th.homeOf).toHaveLength(2)
    expect(residents(s).every((r) => r.homeId === th.id)).toBe(true)
  })

  it('if home can’t be reached from the entry, they appear at the square; failing that, at their door', () => {
    const { s } = town()
    // An entry tile walled in by water.
    s.town.roadEntry = tileIndex(s, 0, 0)
    s.map.terrain[tileIndex(s, 1, 0)] = Terrain.Water
    s.map.terrain[tileIndex(s, 0, 1)] = Terrain.Water
    s.map.terrain[tileIndex(s, 1, 1)] = Terrain.Water
    const sq = makeBuilding(s, 'townSquare', 30, 30)
    s.town.squareId = sq.id
    const home = makeBuilding(s, 'cottage', 20, 20)
    const r = spawnResident(s, home, ctx)
    expect(r.x >= 30 && r.x <= 33 && r.z >= 30 && r.z <= 33).toBe(true)
    // No square either: the door.
    s.town.squareId = null
    const home2 = makeBuilding(s, 'cottage', 40, 20)
    const r2 = spawnResident(s, home2, ctx)
    expect(distanceToEntity(home2, r2.x, r2.z)).toBeLessThan(1.5)
  })
})

describe('daily routine', () => {
  it('dusk: everyone walks home and stays indoors; dawn: they leave for work or the square', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 30, 30)
    const r = addResident(s, 32, 33)
    hireAt(sim, r, mill.id)
    atTime(s, TUNING.duskAt - 0.0005)
    run(sim, secs(60))
    expect(isWorkday(s)).toBe(false)
    expect(r.atHome).toBe(true)
    expect(r.task.t).toBe('home')
    atTime(s, TUNING.dawnAt - 0.0005)
    run(sim, secs(40))
    expect(r.atHome).toBe(false)
    expect(distanceToEntity(mill, r.x, r.z)).toBeLessThanOrEqual(TUNING.interactReach)
  })

  it('a courier carrying goods at dusk finishes the delivery, then goes home', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 10, 30)
    const hut = makeBuilding(s, 'foresterHut', 20, 30)
    const crate = makeBuilding(s, 'crate', 45, 30)
    const r = addResident(s, 12, 33)
    hireAt(sim, r, post.id)
    hut.staffLimit = 0
    addItem(hut.out, 'log', 20)
    let guard = 0
    while (!(r.carrying && r.task.t === 'walk') && guard++ < secs(60)) sim.tick()
    expect(r.carrying?.qty).toBe(20)
    atTime(s, TUNING.duskAt - 0.0002)
    run(sim, secs(80))
    expect(countItem(crate.storage, 'log')).toBe(20)
    expect(r.atHome).toBe(true)
  })
})

describe('foresters', () => {
  it('fell trees within the hut’s radius and carry the logs into its store', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    for (let i = 0; i < 4; i++) addTree(s, 27 + i * 2, 26)
    const far = addTree(s, 5, 50)
    const r = addResident(s, 31, 33)
    hireAt(sim, r, hut.id)
    run(sim, secs(150))
    // Every log from every tree felled (replanted saplings can grow back and be felled too) is
    // in the hut's store or in hand.
    expect(hut.today).toBeGreaterThanOrEqual(4)
    expect(countItem(hut.out, 'log') + (r.carrying?.item === 'log' ? r.carrying.qty : 0) + piles(s, 'log')).toBe(TUNING.logsPerTree * hut.today)
    expect(countItem(hut.out, 'log')).toBeGreaterThan(0)
    expect(far.stage).toBe('tree')
  })

  it('replant saplings from the hut on free grass within the radius', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    addItem(hut.out, 'sapling', 3)
    const r = addResident(s, 31, 33)
    hireAt(sim, r, hut.id)
    run(sim, secs(40))
    const planted = Object.values(s.entities).filter((e) => e.kind === 'tree' && e.planted)
    expect(planted).toHaveLength(3)
    for (const t of planted) if (t.kind === 'tree') expect(Math.hypot(t.x + 0.5 - 31, t.z + 0.5 - 31)).toBeLessThanOrEqual(TUNING.foresterRadius)
  })

  it('chopper with no trees: idles with a reason, and resumes when a tree regrows', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    const t = addTree(s, 33, 27)
    t.stage = 'stump'
    t.grow = 60
    t.growTotal = 60
    const r = addResident(s, 31, 33)
    hireAt(sim, r, hut.id)
    run(sim, 5)
    expect(r.task.t === 'idle' && r.task.reason).toMatch(/No trees/)
    run(sim, secs(40))
    expect(t.stage).toBe('stump')
    expect(hut.today).toBe(1)
  })

  it('skip a sapling pile they can’t reach and keep working', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    // A pile walled in by trees on every side.
    for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]] as const) addTree(s, 34 + dx, 26 + dz)
    s.entities['pileX'] = { id: 'pileX', kind: 'pile', x: 34.5, z: 26.5, item: 'sapling', qty: 1 }
    const r = addResident(s, 31, 33)
    hireAt(sim, r, hut.id)
    run(sim, secs(20))
    expect(hut.today).toBeGreaterThan(0)
  })

  it('with a full store, they stop and say so', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    addItem(hut.out, 'log', TUNING.hutOutSlots * TUNING.stackSize)
    addTree(s, 33, 27)
    const r = addResident(s, 31, 33)
    hireAt(sim, r, hut.id)
    run(sim, 5)
    expect(r.task.t === 'idle' && r.task.reason).toMatch(/Output full/)
  })

  it('E at the hut hands in saplings, or takes its logs', () => {
    const { sim, s, p } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    p.x = 31
    p.z = 32.6
    p.backpack[0] = { item: 'log', qty: 2 }
    p.backpack[1] = { item: 'sapling', qty: 4 }
    exec(sim, { type: 'interact', playerId: P, targetId: hut.id })
    expect(countItem(hut.out, 'sapling')).toBe(4)
    expect(countItem(p.backpack, 'log')).toBe(2)
    addItem(hut.out, 'log', 10)
    p.cooldown = 0
    exec(sim, { type: 'interact', playerId: P, targetId: hut.id })
    expect(countItem(p.backpack, 'log')).toBe(12)
  })
})

describe('sawyers and the sawmill', () => {
  it('process logs: the player standing beside it saws', () => {
    const { sim, s, p } = town()
    const mill = makeBuilding(s, 'sawmill', 30, 30)
    mill.logsIn = 10
    p.x = 31
    p.z = 32.6
    run(sim, TUNING.sawmillTicksPerLog * 10 + 5)
    expect(mill.planksOut).toBe(20)
    expect(mill.today).toBe(20)
  })

  it('unattended sawmill waits, and resumes when a sawyer arrives', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 30, 30)
    mill.logsIn = 5
    run(sim, TUNING.sawmillTicksPerLog * 3)
    expect(mill.planksOut).toBe(0)
    const r = addResident(s, 31, 33)
    hireAt(sim, r, mill.id)
    run(sim, TUNING.sawmillTicksPerLog * 5 + secs(5))
    expect(mill.planksOut).toBe(10)
  })

  it('a sawyer is off duty at night, so the saw waits for morning', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 30, 30)
    const r = addResident(s, 31, 33)
    hireAt(sim, r, mill.id)
    atTime(s, 0.9)
    mill.logsIn = 5
    run(sim, secs(30))
    expect(mill.planksOut).toBe(0)
  })
})

describe('stall keepers', () => {
  it('unattended sale: ticked goods a courier brings are sold', () => {
    const { sim, s } = town()
    const stall = makeBuilding(s, 'marketStall', 30, 30)
    const crate = makeBuilding(s, 'crate', 20, 30)
    const post = makeBuilding(s, 'courierPost', 40, 30)
    addItem(crate.storage, 'plank', 10)
    const keeper = addResident(s, 31, 33)
    const courier = addResident(s, 41, 33)
    hireAt(sim, keeper, stall.id)
    hireAt(sim, courier, post.id)
    run(sim, secs(90))
    expect(s.coins).toBe(10 * 3)
    expect(stall.today).toBe(30)
  })

  it('unticked items stay put', () => {
    const { sim, s } = town()
    const stall = makeBuilding(s, 'marketStall', 30, 30)
    const crate = makeBuilding(s, 'crate', 20, 30)
    const post = makeBuilding(s, 'courierPost', 40, 30)
    addItem(crate.storage, 'stone', 10)
    hireAt(sim, addResident(s, 31, 33), stall.id)
    hireAt(sim, addResident(s, 41, 33), post.id)
    run(sim, secs(60))
    expect(s.deliveries.some((d) => d.item === 'stone')).toBe(false)
    expect(countItem(crate.storage, 'stone')).toBe(10)
    exec(sim, { type: 'setStallItems', playerId: P, stallId: stall.id, items: ['plank', 'stone'] })
    run(sim, secs(60))
    expect(countItem(crate.storage, 'stone')).toBe(0)
  })

  it('only sellable goods can be ticked', () => {
    const { sim, s } = town()
    const stall = makeBuilding(s, 'marketStall', 30, 30)
    expect(rejection(exec(sim, { type: 'setStallItems', playerId: P, stallId: stall.id, items: ['sawdust'] }))).toMatch(/sellable/)
    expect(stall.sells).toEqual(['plank', ...VISITOR_MENU])
  })
})

describe('quickest routes and staying sound', () => {
  it('re-routes when a building blocks its path', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 40, 30)
    const hut = makeBuilding(s, 'foresterHut', 42, 26)
    hut.staffLimit = 0
    const crate = makeBuilding(s, 'crate', 18, 33)
    addItem(hut.out, 'log', 20)
    const r = addResident(s, 41, 33)
    hireAt(sim, r, post.id)
    let guard = 0
    while (!(r.carrying && r.task.t === 'walk') && guard++ < secs(30)) sim.tick()
    for (let z = 24; z <= 36; z += 3) makeBuilding(s, 'cottage', 29, z)
    run(sim, secs(60))
    expect(countItem(crate.storage, 'log')).toBe(20)
  })

  it('a worker never acts on something out of reach', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    const r = addResident(s, 31, 33)
    hireAt(sim, r, hut.id)
    const far = addTree(s, 50, 50)
    r.task = { t: 'act', targetId: far.id, tile: 0, ticks: 1, action: 'chop' }
    run(sim, 1)
    expect(far.hp).toBe(TUNING.chopsPerTree)
  })

  it('a carrier follows a building that is moved while it walks there, and delivers in reach', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 18, 30)
    const hut = makeBuilding(s, 'foresterHut', 20, 26)
    hut.staffLimit = 0
    const crate = makeBuilding(s, 'crate', 40, 30)
    addItem(hut.out, 'log', 20)
    const r = addResident(s, 19, 33)
    hireAt(sim, r, post.id)
    let moved = false
    for (let i = 0; i < secs(60) && countItem(crate.storage, 'log') === 0; i++) {
      sim.tick()
      if (!moved && r.carrying && r.task.t === 'walk') {
        expect(rejection(exec(sim, { type: 'moveBuilding', playerId: P, id: crate.id, x: 24, z: 40, rot: 0 }))).toBeUndefined()
        moved = true
      }
    }
    expect(moved).toBe(true)
    expect(countItem(crate.storage, 'log')).toBe(20)
    expect(distanceToEntity(crate, r.x, r.z)).toBeLessThanOrEqual(TUNING.interactReach)
  })

  it('removing a worker who carries goods: the goods end up in storage or a pile, never lost', () => {
    const { sim, s } = town()
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    const r = addResident(s, 31, 33)
    hireAt(sim, r, hut.id)
    r.carrying = { item: 'log', qty: 12 }
    exec(sim, { type: 'removeWorker', playerId: P, residentId: r.id })
    run(sim, secs(10))
    expect(r.carrying).toBeNull()
    expect(piles(s, 'log') + countItem(hut.out, 'log')).toBe(12)
  })
})

describe('quirks', () => {
  it('a napping worker delivers the same daily output as one without a quirk', () => {
    function dayOutput(quirk: ResidentEntity['quirk']): number {
      const { sim, s } = town(`QUIRK-${quirk}`)
      const post = makeBuilding(s, 'courierPost', 28, 33)
      const hut = makeBuilding(s, 'foresterHut', 30, 30)
      const crate = makeBuilding(s, 'crate', 32, 30)
      hut.staffLimit = 0
      const r = addResident(s, 31.5, 32.5)
      r.quirk = quirk
      hireAt(sim, r, post.id)
      atTime(s, TUNING.dawnAt + 0.0001)
      // Unlimited goods next to an always-empty crate: output limited only by the daily cap.
      while (isWorkday(s)) {
        hut.out[0] = { item: 'log', qty: 99 }
        crate.storage.fill(null)
        sim.tick()
      }
      return s.notebook.stats['workerDeliveries'] ?? 0
    }
    const napper = dayOutput('napper')
    const plain = dayOutput('hummer')
    expect(napper).toBe(plain)
    expect(napper).toBeGreaterThan(0)
    expect(napper * 2).toBeLessThanOrEqual(TUNING.dailyActionCap + 1)
  }, 60_000)
})
