// Visitors spec (visitors-and-chains task 4.2) and the stall selling they rely on (task 4.1).
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { addItem, countItem } from '../inventory'
import { createSim, defaultSettings, deserialize, newGame, serialize } from '../index'
import { townSquare } from '../square'
import { addResident, atTime, exec, P, rejection } from '../testing'
import { TICK_HZ, TUNING } from '../tuning'
import type { BuildingEntity, GameState, ItemKind, SimEvent, VisitorEntity } from '../types'
import { currentBars } from './progression'
import { makeableMenu, visitingHours, visitors } from './visitors'

const starter = (seed = 'VISITORS-1') => {
  const s = newGame({ ...defaultSettings(seed), starterTown: true })
  return { s, sim: createSim(s) }
}

/** Run ticks, collecting events. */
function play(sim: ReturnType<typeof createSim>, ticks: number): SimEvent[] {
  const out: SimEvent[] = []
  for (let t = 0; t < ticks; t++) {
    sim.tick()
    out.push(...sim.drainEvents())
  }
  return out
}

const stallOf = (s: GameState) => Object.values(s.entities).find((e): e is BuildingEntity => e.kind === 'building' && e.type === 'marketStall')!

/** A visitor standing on the square who wants `wants` (as if just arrived through the road). */
function addVisitor(s: GameState, wants: ItemKind[]): VisitorEntity {
  const sq = townSquare(s)!
  const v: VisitorEntity = {
    id: `e${s.nextId++}`, kind: 'visitor', x: sq.x + 1.5, z: sq.z + 1.5, facing: 0, look: 0, gateway: 'road',
    wants, bought: [], missed: [], arrived: s.tick, step: 'shop', task: null, moving: false, acting: 0,
  }
  s.entities[v.id] = v
  return v
}

/** Give the stall a keeper (the starter residents go to the sawmill and the forester's hut) and let them reach it. */
function keepStall(sim: ReturnType<typeof createSim>, s: GameState): BuildingEntity {
  const stall = stallOf(s)
  const r = addResident(s, stall.x + 0.5, stall.z + stall.d + 0.6)
  expect(rejection(exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId: stall.id }))).toBeUndefined()
  play(sim, 5 * TICK_HZ)
  return stall
}

/** Stop new arrivals so a test watches only its own visitor. */
const noArrivals = (s: GameState) => { s.settings.rules.maxVisitors = 0 }

describe('arriving', () => {
  it('First visitor: a new town’s first morning brings a visitor at the road’s entry, who walks to the square', () => {
    const { s, sim } = starter()
    const ev = play(sim, 90 * TICK_HZ)
    const first = ev.find((e) => e.type === 'visitorArrived')
    expect(first).toBeDefined()
    expect(first?.type === 'visitorArrived' && first.gateway).toBe('road')
    expect(s.notebook.stats.visitors).toBeGreaterThan(0)
  }, 30_000)

  it('Deterministic: the same seed and commands give the same visitors at the same times', () => {
    const trace = () => {
      const { sim } = starter('VISITORS-DET')
      return play(sim, 3 * 60 * TICK_HZ)
        .filter((e) => e.type === 'visitorArrived' || e.type === 'visitorBought' || e.type === 'visitorLeft')
        .map((e) => JSON.stringify(e))
    }
    const a = trace()
    expect(a.length).toBeGreaterThan(0)
    expect(trace()).toEqual(a)
  }, 60_000)

  it('Night: no visitor arrives at night, and none remain in town', () => {
    const { s, sim } = starter()
    atTime(s, TUNING.duskAt - 0.06)
    play(sim, 30 * TICK_HZ) // some may still be about
    atTime(s, TUNING.duskAt + 0.05)
    expect(visitingHours(s)).toBe(false)
    const ev = play(sim, 60 * TICK_HZ)
    expect(ev.filter((e) => e.type === 'visitorArrived')).toEqual([])
    expect(visitors(s)).toEqual([])
  }, 30_000)

  it('Cap: with the setting at 3, never more than 3 visitors are in town', () => {
    const { s, sim } = starter()
    s.settings.rules.maxVisitors = 3
    s.progress.best.tourism = 2500 // the fastest arrivals
    let most = 0
    for (let t = 0; t < 120 * TICK_HZ; t++) {
      sim.tick()
      most = Math.max(most, visitors(s).length)
    }
    expect(most).toBeLessThanOrEqual(3)
    expect(most).toBeGreaterThan(0)
  }, 30_000)

  it('Off: with the setting at 0, no visitors arrive', () => {
    const { sim } = starter()
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: P, key: 'maxVisitors', value: 0 }))).toBeUndefined()
    const ev = play(sim, 90 * TICK_HZ)
    expect(ev.filter((e) => e.type === 'visitorArrived')).toEqual([])
  }, 30_000)

  it('rejects an out-of-range visitor setting', () => {
    const { sim } = starter()
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: P, key: 'maxVisitors', value: 21 }))).toMatch(/between 0 and 20/)
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: P, key: 'keepLevel', value: 5 }))).toMatch(/between 10 and 99/)
  })
})

describe('shopping', () => {
  it('Buying bread: a visitor buys one loaf at a staffed stall, and the town earns 8 coins', () => {
    const { s, sim } = starter()
    noArrivals(s)
    const stall = keepStall(sim, s)
    expect(stall.staff.length).toBeGreaterThan(0)
    addItem(stall.storage, 'bread', 3)
    const v = addVisitor(s, ['bread'])
    const coins = s.coins
    const ev = play(sim, 30 * TICK_HZ)
    const bought = ev.find((e) => e.type === 'visitorBought')
    expect(bought?.type === 'visitorBought' && bought.coins).toBe(8)
    expect(v.bought).toEqual(['bread'])
    expect(countItem(stall.storage, 'bread')).toBe(2)
    expect(s.coins - coins).toBeGreaterThanOrEqual(8)
  }, 30_000)

  it('Bread waits for visitors: the keeper never sells bread to the market', () => {
    const { s, sim } = starter()
    noArrivals(s)
    const stall = keepStall(sim, s)
    addItem(stall.storage, 'bread', 5)
    play(sim, 30 * TICK_HZ)
    expect(countItem(stall.storage, 'bread')).toBe(5)
  }, 30_000)

  it('Nothing available: with no bakery unlocked, no visitor wants bread', () => {
    const s = newGame({ ...defaultSettings('VISITORS-EMPTY'), starterTown: false })
    expect(makeableMenu(s)).not.toContain('bread')
  })

  it('Full visit: a served visitor rests near the square, walks back to the road and is gone, happy', () => {
    const { s, sim } = starter()
    noArrivals(s)
    addItem(keepStall(sim, s).storage, 'bread', 2)
    const v = addVisitor(s, ['bread'])
    const ev = play(sim, 120 * TICK_HZ)
    const left = ev.find((e) => e.type === 'visitorLeft' && e.id === v.id)
    expect(left?.type === 'visitorLeft' && left.mood).toBe('happy')
    expect(s.entities[v.id]).toBeUndefined()
    expect(s.notebook.stats.visitorsServed).toBe(1)
    expect(s.visitors.servedToday).toBe(1)
  }, 30_000)

  it('Sad visitor: one who wanted bread and found none leaves sad, saying what they missed', () => {
    const { s, sim } = starter()
    noArrivals(s)
    const v = addVisitor(s, ['bread'])
    const ev = play(sim, 120 * TICK_HZ)
    const left = ev.find((e) => e.type === 'visitorLeft' && e.id === v.id)
    expect(left?.type === 'visitorLeft' && left.mood).toBe('sad')
    expect(left?.type === 'visitorLeft' && left.missed).toEqual(['bread'])
    expect(s.notebook.stats['missed:bread']).toBe(1)
  }, 30_000)

  it('Served visitor: Tourism rises more for a visitor who bought something', () => {
    const { s } = starter()
    const before = currentBars(s).tourism
    s.notebook.stats.visitors = 10
    const sightseers = currentBars(s).tourism - before
    s.notebook.stats.visitorsServed = 10
    expect(currentBars(s).tourism - before).toBeGreaterThan(sightseers)
  })
})

describe('gateways', () => {
  it('Second gateway: with a shuttle stop, visitors also arrive there', () => {
    const { s, sim } = starter()
    const sq = townSquare(s)!
    const stop = makeBuilding(s, 'shuttleStop', sq.x - 6, sq.z - 6)
    s.progress.best.tourism = 2500
    const ev = play(sim, 180 * TICK_HZ)
    const at = new Set(ev.flatMap((e) => (e.type === 'visitorArrived' ? [e.gateway] : [])))
    expect(at.has('road')).toBe(true)
    expect(at.has(stop.id)).toBe(true)
  }, 60_000)

  it('Train arrives: every 3 in-game hours a group of up to 4 arrives at the station', () => {
    const { s, sim } = starter()
    const sq = townSquare(s)!
    const station = makeBuilding(s, 'trainStation', sq.x - 9, sq.z - 8)
    s.settings.rules.maxVisitors = 20
    const ev = play(sim, Math.round((TUNING.trainEveryHours / 24) * TUNING.dayTicks) + 5 * TICK_HZ)
    const fromTrain = ev.filter((e) => e.type === 'visitorArrived' && e.train && e.gateway === station.id)
    expect(fromTrain.length).toBeGreaterThan(0)
    expect(fromTrain.length).toBeLessThanOrEqual(TUNING.trainGroup)
  }, 60_000)
})

describe('saving', () => {
  it('Visitors saved: a town saved mid-visit carries on exactly as if it had never stopped', () => {
    const a = starter('VISITORS-SAVE')
    play(a.sim, 75 * TICK_HZ)
    expect(visitors(a.s).length).toBeGreaterThan(0)
    const b = createSim(deserialize(serialize(a.s)))
    play(a.sim, 30 * TICK_HZ)
    play(b, 30 * TICK_HZ)
    expect(b.getState()).toEqual(a.sim.getState())
  }, 60_000)
})
