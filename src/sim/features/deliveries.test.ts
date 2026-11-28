// Deliveries spec: posting, the oldest-doable queue, couriers, staff fallback, hand deliveries,
// cancelling, and nothing ever being lost.
import { VISITOR_MENU } from '../tuning'
import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { addItem, countItem } from '../inventory'
import { addResident, addTree, atTime, blankTown, exec, P, rejection, run } from '../testing'
import { TUNING } from '../tuning'
import type { BlueprintEntity, Delivery, GameState, PileEntity, ResidentEntity } from '../types'
import { addEntity, newId } from '../world'
import { claimNext, deliveryProblem, releaseUnreachable, updateDeliveries } from './deliveries'
import { takeFrom } from './stock'
import { residents } from './workers'

const secs = (n: number) => n * 20

function town(seed = 'DELIVERIES') {
  const t = blankTown(seed)
  atTime(t.s, 0.3)
  return t
}

function blueprint(s: GameState, x: number, z: number, needed: BlueprintEntity['needed']): BlueprintEntity {
  return addEntity<BlueprintEntity>(s, { id: newId(s), kind: 'blueprint', type: 'cottage', x, z, rot: 0, w: 3, d: 3, variant: 0, needed, delivered: {}, constructing: -1 })
}

function hire(sim: ReturnType<typeof town>['sim'], r: ResidentEntity, workplaceId: string) {
  expect(rejection(exec(sim, { type: 'assignWorker', playerId: P, residentId: r.id, workplaceId }))).toBeUndefined()
}

const toOf = (s: GameState, id: string) => s.deliveries.filter((d) => d.to === id)

describe('posting', () => {
  it('blueprint needs planks: deliveries for planks and stone join the back of the queue', () => {
    const { s } = town()
    blueprint(s, 20, 20, { plank: 16, stone: 4 })
    updateDeliveries(s)
    expect(s.deliveries.map((d) => [d.item, d.qty])).toEqual([['plank', 16], ['stone', 4]])
  })

  it('large needs are split into one-carry deliveries', () => {
    const { s } = town()
    blueprint(s, 20, 20, { plank: 45 })
    updateDeliveries(s)
    expect(s.deliveries.map((d) => d.qty)).toEqual([20, 20, 5])
  })

  it('output fills up: a hut holding more logs than its store-at level posts a store job', () => {
    const { s } = town()
    const hut = makeBuilding(s, 'foresterHut', 20, 20)
    addItem(hut.out, 'log', TUNING.storeAt - 1)
    updateDeliveries(s)
    expect(s.deliveries).toEqual([])
    addItem(hut.out, 'log', 6)
    updateDeliveries(s)
    expect(s.deliveries.map((d) => [d.item, d.qty, d.from, d.to])).toEqual([['log', 25, hut.id, null]].map(([i, q, f, t]) => [i, Math.min(TUNING.courierCarry, q as number), f, t]))
  })

  it('a sawmill and a stall ask for goods only while they have staff', () => {
    const { sim, s } = town()
    const mill = makeBuilding(s, 'sawmill', 20, 20)
    const stall = makeBuilding(s, 'marketStall', 30, 20)
    updateDeliveries(s)
    expect(s.deliveries).toEqual([])
    hire(sim, addResident(s, 21, 23), mill.id)
    hire(sim, addResident(s, 31, 23), stall.id)
    updateDeliveries(s)
    expect(toOf(s, mill.id).map((d) => d.item)).toEqual(['log'])
    expect(toOf(s, stall.id).map((d) => d.item)).toEqual(['plank'])
  })
})

describe('the queue', () => {
  it('a blocked delivery keeps its place while a courier takes a newer doable one', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 10, 30)
    const bp = blueprint(s, 40, 40, { plank: 10 })
    updateDeliveries(s)
    const mill = makeBuilding(s, 'sawmill', 30, 30)
    const hut = makeBuilding(s, 'foresterHut', 20, 30)
    hut.staffLimit = 0
    addItem(hut.out, 'log', 10)
    hire(sim, addResident(s, 31, 33), mill.id)
    const courier = addResident(s, 11, 33)
    hire(sim, courier, post.id)
    run(sim, secs(2))
    const first = s.deliveries[0] as Delivery
    expect(first.to).toBe(bp.id)
    expect(first.claim).toBeNull()
    expect(deliveryProblem(s, first)).toMatch(/No planks/)
    expect(s.deliveries.find((d) => d.to === mill.id && d.claim)?.claim?.by).toBe(courier.id)
  })

  it('claimed once: two free couriers, one doable delivery', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 10, 30)
    const crate = makeBuilding(s, 'crate', 30, 30)
    addItem(crate.storage, 'plank', 5)
    blueprint(s, 40, 40, { plank: 5 })
    const a = addResident(s, 11, 33)
    const b = addResident(s, 12, 33)
    hire(sim, a, post.id)
    hire(sim, b, post.id)
    run(sim, secs(2))
    const claimed = residents(s).filter((r) => r.deliveryId)
    expect(claimed).toHaveLength(1)
  })

  it('a courier fetches logs from a forester’s hut for the sawmill', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 10, 30)
    const hut = makeBuilding(s, 'foresterHut', 20, 30)
    const mill = makeBuilding(s, 'sawmill', 40, 30)
    hut.staffLimit = 0
    addItem(hut.out, 'log', 15)
    hire(sim, addResident(s, 41, 33), mill.id)
    hire(sim, addResident(s, 11, 33), post.id)
    run(sim, secs(40))
    expect(countItem(hut.out, 'log')).toBe(0)
    expect(mill.logsIn + mill.planksOut / TUNING.planksPerLog + mill.progress * 0).toBeGreaterThanOrEqual(15)
    expect(s.notebook.stats['workerDeliveries']).toBeGreaterThanOrEqual(1)
  })
})

describe('staff fallback', () => {
  function noCourierPost(fallbackSecs: number) {
    const t = town(`FALLBACK-${fallbackSecs}`)
    const { sim, s } = t
    s.settings.rules.courierFallbackSecs = fallbackSecs
    const hut = makeBuilding(s, 'foresterHut', 20, 30)
    const mill = makeBuilding(s, 'sawmill', 34, 30)
    addItem(hut.out, 'log', 10)
    const forester = addResident(s, 21, 33)
    hire(sim, forester, hut.id)
    hire(sim, addResident(s, 35, 33), mill.id)
    return { ...t, hut, mill, forester }
  }

  for (const delay of [10, TUNING.courierFallbackSecs.default, 120]) {
    it(`no courier post: after ${delay} s a forester carries logs to the sawmill`, () => {
      const { sim, s, mill, forester } = noCourierPost(delay)
      run(sim, secs(delay - 3))
      expect(forester.deliveryId).toBeNull()
      expect(mill.logsIn).toBe(0)
      let carried = false
      for (let i = 0; i < secs(40); i++) {
        sim.tick()
        if (forester.deliveryId) carried = true
      }
      expect(carried).toBe(true)
      expect(mill.logsIn + mill.planksOut).toBeGreaterThan(0)
      expect(s.deliveries.every((d) => d.claim?.by !== forester.id || d.claim.picked)).toBe(true)
    }, 60_000)
  }

  it('crates and sheds never fall back: a job from a crate waits for a courier or the player', () => {
    const { sim, s } = town()
    const crate = makeBuilding(s, 'crate', 20, 30)
    const mill = makeBuilding(s, 'sawmill', 34, 30)
    addItem(crate.storage, 'log', 10)
    const sawyer = addResident(s, 35, 33)
    hire(sim, sawyer, mill.id)
    run(sim, secs(TUNING.courierFallbackSecs.max + 10))
    expect(sawyer.deliveryId).toBeNull()
    expect(countItem(crate.storage, 'log')).toBe(10)
  }, 60_000)
})

describe('hand deliveries, cancelling and nothing lost', () => {
  it('player beats the courier: the delivery is removed, and the courier stores what it carries', () => {
    const { sim, s, p } = town()
    const post = makeBuilding(s, 'courierPost', 10, 30)
    const crate = makeBuilding(s, 'crate', 12, 26)
    const bp = blueprint(s, 44, 40, { plank: 16 })
    addItem(crate.storage, 'plank', 16)
    const courier = addResident(s, 11, 33)
    hire(sim, courier, post.id)
    let guard = 0
    while (!(courier.carrying && courier.task.t === 'walk') && guard++ < secs(30)) sim.tick()
    expect(courier.carrying?.qty).toBe(16)
    // The player delivers 16 planks by hand first.
    p.x = 43.5
    p.z = 39.5
    p.backpack[0] = { item: 'plank', qty: 16 }
    exec(sim, { type: 'interact', playerId: P, targetId: bp.id })
    expect(bp.delivered.plank).toBe(16)
    run(sim, secs(60))
    expect(toOf(s, bp.id)).toEqual([])
    expect(courier.carrying).toBeNull()
    expect(countItem(crate.storage, 'plank')).toBe(16)
  })

  it('unclaimed deliveries shrink when the player delivers part by hand', () => {
    const { sim, s, p } = town()
    const bp = blueprint(s, 44, 40, { plank: 16 })
    updateDeliveries(s)
    p.x = 43.5
    p.z = 39.5
    p.backpack[0] = { item: 'plank', qty: 10 }
    exec(sim, { type: 'interact', playerId: P, targetId: bp.id })
    updateDeliveries(s)
    expect(toOf(s, bp.id).map((d) => d.qty)).toEqual([6])
  })

  it('cancel a stuck delivery: it leaves the queue and, still needed, comes back at the back', () => {
    const { sim, s } = town()
    const bp = blueprint(s, 40, 40, { plank: 10 })
    const crate = makeBuilding(s, 'crate', 20, 30)
    addItem(crate.storage, 'stone', 3)
    updateDeliveries(s)
    blueprint(s, 20, 40, { stone: 3 })
    updateDeliveries(s)
    const stuck = s.deliveries[0] as Delivery
    expect(stuck.to).toBe(bp.id)
    exec(sim, { type: 'cancelDelivery', playerId: P, deliveryId: stuck.id })
    expect(s.deliveries.some((d) => d.id === stuck.id)).toBe(false)
    run(sim, secs(1))
    const again = s.deliveries[s.deliveries.length - 1] as Delivery
    expect([again.to, again.item, again.qty]).toEqual([bp.id, 'plank', 10])
    expect(s.deliveries[0]?.item).toBe('stone')
  })

  it('reassigned mid-delivery: the 20 planks a removed courier carries end up in storage or a pile', () => {
    const { sim, s } = town()
    const post = makeBuilding(s, 'courierPost', 10, 30)
    const crate = makeBuilding(s, 'crate', 12, 26)
    const store = makeBuilding(s, 'storageShed', 40, 26)
    blueprint(s, 44, 40, { plank: 20 })
    addItem(crate.storage, 'plank', 20)
    const courier = addResident(s, 11, 33)
    hire(sim, courier, post.id)
    let guard = 0
    while (!(courier.carrying && courier.task.t === 'walk') && guard++ < secs(30)) sim.tick()
    exec(sim, { type: 'removeWorker', playerId: P, residentId: courier.id })
    run(sim, secs(60))
    const piled = Object.values(s.entities).filter((e): e is PileEntity => e.kind === 'pile' && e.item === 'plank').reduce((n, e) => n + e.qty, 0)
    expect(courier.carrying).toBeNull()
    expect(countItem(crate.storage, 'plank') + countItem(store.storage, 'plank') + piled).toBe(20)
  })
})

describe('soak', () => {
  it('a busy town over three days never loses a log or a plank', () => {
    const started = performance.now()
    const { sim, s } = town('SOAK')
    const hut = makeBuilding(s, 'foresterHut', 30, 30)
    makeBuilding(s, 'sawmill', 20, 30)
    makeBuilding(s, 'marketStall', 40, 30)
    makeBuilding(s, 'crate', 30, 40)
    makeBuilding(s, 'courierPost', 20, 40)
    for (let i = 0; i < 12; i++) addTree(s, 24 + i, 24 + (i % 3))
    for (let i = 0; i < 5; i++) addResident(s, 30 + i, 36)
    blueprint(s, 44, 44, { plank: 30, log: 10 })
    run(sim, TUNING.dayTicks * 3)

    const all = (item: 'log' | 'plank') => {
      let n = 0
      for (const e of Object.values(s.entities)) {
        if (e.kind === 'pile' && e.item === item) n += e.qty
        if (e.kind === 'resident' && e.carrying?.item === item) n += e.carrying.qty
        if (e.kind === 'blueprint' || (e.kind === 'building' && e.type === 'cottage' && e.id.startsWith('e'))) { /* counted below */ }
        if (e.kind === 'building') {
          n += countItem(e.storage, item) + countItem(e.out, item)
          if (item === 'log') n += e.logsIn
          if (item === 'plank') n += e.planksOut
        }
      }
      for (const p of Object.values(s.players)) n += countItem(p.backpack, item)
      return n
    }
    const used = (item: 'log' | 'plank') => {
      // Delivered into blueprints (still standing or completed).
      let n = 0
      for (const e of Object.values(s.entities)) if (e.kind === 'blueprint') n += e.delivered[item] ?? 0
      if (!Object.values(s.entities).some((e) => e.kind === 'blueprint')) n += item === 'plank' ? 30 : 10
      return n
    }
    const felled = (s.notebook.stats['workerTreesFelled'] ?? 0) * TUNING.logsPerTree
    const planksMade = s.notebook.stats['planksMade'] ?? 0
    const logsSawn = planksMade / TUNING.planksPerLog
    const sold = (item: string) => s.notebook.stats[`sold:${item}`] ?? 0
    expect(hut.today + hut.yesterday).toBeGreaterThan(0)
    expect(felled).toBeGreaterThan(0)
    expect(planksMade).toBeGreaterThan(0)
    expect(all('log') + logsSawn + sold('log') + used('log')).toBe(felled)
    expect(all('plank') + sold('plank') + used('plank')).toBe(planksMade)
    const ms = performance.now() - started
    console.log(`soak: 3 days in ${Math.round(ms)} ms; felled ${felled} logs, sawn ${planksMade} planks, sold ${sold('plank')} planks, coins ${s.coins}`)
  }, 120_000)
})

describe('review fixes', () => {
  it('a job nobody can reach is skipped for a while, so newer jobs still get done', () => {
    const { s } = town()
    const crate = makeBuilding(s, 'crate', 30, 30)
    addItem(crate.storage, 'plank', 40)
    blueprint(s, 20, 20, { plank: 10 })
    blueprint(s, 40, 20, { plank: 10 })
    updateDeliveries(s)
    const [first, second] = s.deliveries as [Delivery, Delivery]
    const [a, b] = [addResident(s, 25, 25), addResident(s, 26, 25)]
    expect(claimNext(s, a)).toBe(first)
    releaseUnreachable(s, a)
    expect(deliveryProblem(s, first)).toMatch(/reached/)
    expect(claimNext(s, a)).toBe(second)
    s.tick += secs(31)
    expect(claimNext(s, b)).toBe(first)
  })

  it('a stall hands back stock it no longer sells; couriers never take what it sells', () => {
    const { s } = town()
    const stall = makeBuilding(s, 'marketStall', 20, 20)
    makeBuilding(s, 'crate', 30, 30)
    addItem(stall.storage, 'log', 5)
    addItem(stall.storage, 'plank', 5)
    expect(stall.sells).toEqual(['plank', ...VISITOR_MENU])
    updateDeliveries(s)
    expect(s.deliveries.map((d) => [d.item, d.qty, d.from, d.to])).toEqual([['log', 5, stall.id, null]])
    expect(takeFrom(stall, 'plank', 5)).toBe(0)
    expect(takeFrom(stall, 'log', 5)).toBe(5)
  })
})
