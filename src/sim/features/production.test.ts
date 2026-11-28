import { describe, expect, it } from 'vitest'
import { makeBuilding } from '../construct'
import { countItem } from '../inventory'
import { exec, makeSim, P, player, rejection, run } from '../testing'
import { TUNING } from '../tuning'
import type { GameState, PileEntity, TreeEntity } from '../types'
import { addEntity, newId } from '../world'
import { canPlantAt, chopTree, plantSapling } from './trees'

function tree(s: GameState, x: number, z: number): TreeEntity {
  return addEntity<TreeEntity>(s, { id: newId(s), kind: 'tree', x, z, stage: 'tree', hp: TUNING.chopsPerTree, grow: 0, growTotal: 0, planted: false, variant: 0 })
}

const noCtx = { emit: () => {} }

describe('forestry', () => {
  it('a tree takes several chops, then becomes a stump and drops logs beside it', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const t = tree(s, Math.floor(p.x) + 1, Math.floor(p.z))
    for (let i = 0; i < TUNING.chopsPerTree; i++) {
      p.cooldown = 0
      exec(sim, { type: 'interact', playerId: P, targetId: t.id })
    }
    expect(t.stage).toBe('stump')
    const logs = Object.values(s.entities).filter((e): e is PileEntity => e.kind === 'pile' && e.item === 'log')
    expect(logs.reduce((n, pl) => n + pl.qty, 0)).toBe(TUNING.logsPerTree)
    expect(s.notebook.stats['treesFelled']).toBe(1)
  })

  it('a stump regrows through a sapling stage after its regrowth period', () => {
    const sim = makeSim()
    const s = sim.getState()
    const t = tree(s, 2, 2)
    t.hp = 1
    chopTree(s, t, noCtx, 0, 0)
    expect(t.stage).toBe('stump')
    run(sim, Math.ceil(TUNING.stumpRegrowTicks * TUNING.stumpSaplingStageAt) + 1)
    expect(t.stage).toBe('sapling')
    run(sim, TUNING.stumpRegrowTicks)
    expect(t.stage).toBe('tree')
    expect(t.hp).toBe(TUNING.chopsPerTree)
  }, 30_000)

  it('a tree waits to finish growing while the mayor stands on it, so they never get stuck', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const t = tree(s, Math.floor(p.x), Math.floor(p.z)) // right under the mayor
    t.stage = 'sapling'
    t.grow = 1
    t.growTotal = 100
    run(sim, 20)
    expect(t.stage).toBe('sapling')
    // The mayor can still walk off it...
    const before = p.x
    exec(sim, { type: 'setMoveInput', playerId: P, x: 1, y: 0 })
    run(sim, 10)
    expect(p.x).not.toBe(before)
    exec(sim, { type: 'setMoveInput', playerId: P, x: 0, y: 0 })
    // ...and once clear, it grows.
    p.x = t.x + 3.5
    run(sim, 2)
    expect(t.stage).toBe('tree')
  })

  it('a planted sapling becomes choppable sooner than a stump regrows', () => {
    const sim = makeSim()
    const s = sim.getState()
    const stump = tree(s, 2, 2)
    stump.hp = 1
    chopTree(s, stump, noCtx, 0, 0)
    const sapling = plantSapling(s, 4, 4)
    run(sim, TUNING.plantedSaplingGrowTicks + 1)
    expect(sapling.stage).toBe('tree')
    expect(stump.stage).not.toBe('tree')
  })

  it('E with a sapling selected plants it on free grass in front of you', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    p.backpack[0] = { item: 'sapling', qty: 2 }
    p.activeSlot = 0
    p.facing = Math.PI / 2 // +x
    exec(sim, { type: 'interact', playerId: P })
    const planted = Object.values(s.entities).find((e): e is TreeEntity => e.kind === 'tree' && e.planted)
    expect(planted?.stage).toBe('sapling')
    expect(countItem(p.backpack, 'sapling')).toBe(1)
    expect(canPlantAt(s, planted?.x ?? 0, planted?.z ?? 0)).toBe(false)
  })
})

describe('sawmill', () => {
  function setup() {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const mill = makeBuilding(s, 'sawmill', Math.floor(p.x) + 1, Math.floor(p.z) - 1)
    return { sim, s, p, mill }
  }

  it('processes deposited logs into planks and sawdust over time', () => {
    const { sim, p, mill } = setup()
    p.backpack[0] = { item: 'log', qty: 10 }
    exec(sim, { type: 'interact', playerId: P, targetId: mill.id })
    expect(mill.logsIn).toBe(10)
    expect(countItem(p.backpack, 'log')).toBe(0)
    run(sim, TUNING.sawmillTicksPerLog * 10 + 5)
    expect(mill.logsIn).toBe(0)
    expect(mill.planksOut).toBe(10 * TUNING.planksPerLog)
    expect(mill.sawdust).toBe(10 * TUNING.sawdustPerLog)
    // collecting
    p.cooldown = 0
    exec(sim, { type: 'interact', playerId: P, targetId: mill.id })
    expect(countItem(p.backpack, 'plank')).toBe(10 * TUNING.planksPerLog)
    expect(mill.planksOut).toBe(0)
  })

  it('sawdust never blocks plank production', () => {
    const { sim, mill } = setup()
    mill.sawdust = 1_000_000
    mill.logsIn = 5
    run(sim, TUNING.sawmillTicksPerLog * 5 + 5)
    expect(mill.planksOut).toBe(5 * TUNING.planksPerLog)
    expect(mill.sawdust).toBe(1_000_000 + 5 * TUNING.sawdustPerLog)
  })

  it('waits when its plank output is full until collected', () => {
    const { sim, mill } = setup()
    mill.planksOut = TUNING.sawmillOutputCap
    mill.logsIn = 3
    run(sim, TUNING.sawmillTicksPerLog * 3 + 5)
    expect(mill.logsIn).toBe(3)
  })
})

describe('carpentry', () => {
  function setup() {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    const bench = makeBuilding(s, 'carpentryBench', Math.floor(p.x) + 1, Math.floor(p.z))
    return { sim, s, p, bench }
  }

  it('crafting a birdhouse consumes planks and adds it to the backpack after the craft time', () => {
    const { sim, p, bench } = setup()
    p.backpack[0] = { item: 'plank', qty: 10 }
    exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item: 'birdhouse' })
    expect(countItem(p.backpack, 'plank')).toBe(10 - TUNING.recipes.birdhouse.planks)
    expect(countItem(p.backpack, 'birdhouse')).toBe(0)
    run(sim, TUNING.recipes.birdhouse.ticks + 1)
    expect(countItem(p.backpack, 'birdhouse')).toBe(1)
    expect(bench.craft).toBeNull()
  })

  it('refuses without enough planks, and while busy', () => {
    const { sim, p, bench } = setup()
    p.backpack[0] = { item: 'plank', qty: 3 }
    expect(rejection(exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item: 'birdhouse' }))).toMatch(/Needs 4 planks/)
    exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item: 'fence' })
    expect(rejection(exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item: 'fence' }))).toBe('The bench is busy')
  })
})
