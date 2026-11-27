import { describe, expect, it } from 'vitest'
import { BUILDINGS } from '../buildings'
import { makeBuilding } from '../construct'
import { countItem } from '../inventory'
import { exec, makeSim, P, player, rejection, run } from '../testing'
import { Floor, Terrain, type BlueprintEntity, type BuildingEntity, type GameState, type PileEntity } from '../types'
import { TUNING } from '../tuning'
import { tileIndex } from '../world'
import { placementProblem, remainingNeeds } from './building'

/** A free owned spot a few tiles from the player. */
function spot(s: GameState): [number, number] {
  const p = player(s)
  return [Math.floor(p.x) + 2, Math.floor(p.z) - 1]
}

function placeSawmill(sim: ReturnType<typeof makeSim>) {
  const s = sim.getState()
  const [x, z] = spot(s)
  exec(sim, { type: 'placeBlueprint', playerId: P, building: 'sawmill', x, z, rot: 0 })
  return Object.values(s.entities).find((e) => e.kind === 'blueprint') as BlueprintEntity
}

describe('placement', () => {
  it('rejects unowned land, water and occupied tiles; accepts a free owned spot', () => {
    const s = makeSim().getState()
    const [x, z] = spot(s)
    expect(placementProblem(s, 'sawmill', x, z, 0)).toBeNull()
    // unowned
    const unowned = s.land.owned.findIndex((o) => !o)
    const ax = (unowned % s.land.cols) * 16 + 4
    const az = Math.floor(unowned / s.land.cols) * 16 + 4
    expect(placementProblem(s, 'sawmill', ax, az, 0)).toMatch(/land you own/)
    // water
    s.map.terrain[tileIndex(s, x, z)] = Terrain.Water
    expect(placementProblem(s, 'sawmill', x, z, 0)).toMatch(/water/)
    s.map.terrain[tileIndex(s, x, z)] = Terrain.Grass
    // occupied
    makeBuilding(s, 'crate', x + 1, z + 1)
    expect(placementProblem(s, 'sawmill', x, z, 0)).toMatch(/in the way/)
  })

  it('rotation swaps the footprint and is applied when placed', () => {
    const sim = makeSim()
    const s = sim.getState()
    const [x, z] = spot(s)
    exec(sim, { type: 'placeBlueprint', playerId: P, building: 'carpentryBench', x: x + 4, z, rot: 0 })
    s.unlockedBuildings.push('carpentryBench')
    exec(sim, { type: 'placeBlueprint', playerId: P, building: 'carpentryBench', x: x + 4, z, rot: 1 })
    const b = Object.values(s.entities).find((e) => e.kind === 'blueprint') as BlueprintEntity
    expect(b.rot).toBe(1)
    expect([b.w, b.d]).toEqual([1, 2])
  })

  it('locked buildings cannot be placed', () => {
    const sim = makeSim()
    const s = sim.getState()
    const [x, z] = spot(s)
    expect(rejection(exec(sim, { type: 'placeBlueprint', playerId: P, building: 'cottage', x, z, rot: 0 }))).toMatch(/not unlocked/)
  })
})

describe('blueprints', () => {
  it('partial delivery shows the remaining materials', () => {
    const sim = makeSim()
    const bp = placeSawmill(sim)
    const s = sim.getState()
    const p = player(s)
    const need = BUILDINGS.sawmill.cost.log as number
    p.backpack[0] = { item: 'log', qty: need - 4 }
    p.x = bp.x - 0.6
    p.z = bp.z + 1
    exec(sim, { type: 'interact', playerId: P, targetId: bp.id })
    expect(remainingNeeds(bp)).toEqual({ log: 4 })
    expect(countItem(p.backpack, 'log')).toBe(0)
  })

  it('delivering the last material plays construction, then the building works', () => {
    const sim = makeSim()
    const bp = placeSawmill(sim)
    const s = sim.getState()
    const p = player(s)
    p.backpack[0] = { item: 'log', qty: 20 }
    p.x = bp.x - 0.6
    p.z = bp.z + 1
    const ev = exec(sim, { type: 'interact', playerId: P, targetId: bp.id })
    expect(countItem(p.backpack, 'log')).toBe(20 - (BUILDINGS.sawmill.cost.log as number))
    expect(ev.some((e) => e.type === 'deliver')).toBe(true)
    run(sim, 1)
    expect((s.entities[bp.id] as BlueprintEntity).constructing).toBeGreaterThan(0)
    sim.drainEvents()
    run(sim, BUILDINGS.sawmill.buildTicks + 2)
    const done = s.entities[bp.id] as BuildingEntity
    expect(done.kind).toBe('building')
    expect(done.type).toBe('sawmill')
    expect(sim.drainEvents().some((e) => e.type === 'buildComplete')).toBe(true)
    expect(s.notebook.stats['built:sawmill']).toBe(1)
  })

  it('cancelling refunds exactly what was delivered as piles', () => {
    const sim = makeSim()
    const bp = placeSawmill(sim)
    const s = sim.getState()
    bp.delivered = { log: 7 }
    exec(sim, { type: 'cancelBlueprint', playerId: P, id: bp.id })
    expect(s.entities[bp.id]).toBeUndefined()
    const piles = Object.values(s.entities).filter((e) => e.kind === 'pile') as PileEntity[]
    expect(piles.map((p) => [p.item, p.qty])).toEqual([['log', 7]])
    expect(s.map.occupant[tileIndex(s, bp.x, bp.z)]).toBe('')
  })
})

describe('move tool', () => {
  it('a moved crate keeps its 50 logs and rotation at the new spot, for free', () => {
    const sim = makeSim()
    const s = sim.getState()
    const [x, z] = spot(s)
    const crate = makeBuilding(s, 'crate', x, z)
    crate.storage[0] = { item: 'log', qty: 50 }
    s.coins = 10
    exec(sim, { type: 'moveBuilding', playerId: P, id: crate.id, x: x + 3, z: z + 2, rot: 2 })
    expect(crate).toMatchObject({ x: x + 3, z: z + 2, rot: 2 })
    expect(countItem(crate.storage, 'log')).toBe(50)
    expect(s.map.occupant[tileIndex(s, x, z)]).toBe('')
    expect(s.map.occupant[tileIndex(s, x + 3, z + 2)]).toBe(crate.id)
    expect(s.coins).toBe(10)
  })
})

describe('painting floors', () => {
  it('a 6-tile path drag deducts 6 tiles of cost; removing refunds it', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    p.backpack[0] = { item: 'stone', qty: 10 }
    const [x, z] = spot(s)
    const tiles = Array.from({ length: 6 }, (_, i) => tileIndex(s, x + i, z + 3))
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles })
    expect(tiles.every((i) => s.map.floor[i] === Floor.Path)).toBe(true)
    expect(countItem(p.backpack, 'stone')).toBe(4)
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'none', tiles })
    expect(tiles.every((i) => s.map.floor[i] === Floor.None)).toBe(true)
    expect(countItem(p.backpack, 'stone')).toBe(10)
  })

  it('is all-or-nothing when materials are short', () => {
    const sim = makeSim()
    const s = sim.getState()
    player(s).backpack[0] = { item: 'stone', qty: 3 }
    const [x, z] = spot(s)
    const tiles = Array.from({ length: 6 }, (_, i) => tileIndex(s, x + i, z + 3))
    expect(rejection(exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles }))).toMatch(/Not enough stone/)
    expect(tiles.some((i) => s.map.floor[i] === Floor.Path)).toBe(false)
  })

  it('flowerbeds add charm and removing them takes it away', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    p.backpack[0] = { item: 'plank', qty: 5 }
    p.backpack[1] = { item: 'sapling', qty: 5 }
    const [x, z] = spot(s)
    const tiles = [tileIndex(s, x, z + 3), tileIndex(s, x + 1, z + 3)]
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'flowerbed', tiles })
    expect(s.charm).toBe(6)
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'none', tiles })
    expect(s.charm).toBe(0)
  })
  it('painting a path over a flowerbed gives the flowerbed back, like removing it', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    p.backpack[0] = { item: 'plank', qty: 5 }
    p.backpack[1] = { item: 'sapling', qty: 5 }
    p.backpack[2] = { item: 'stone', qty: 5 }
    const [x, z] = spot(s)
    const tiles = [tileIndex(s, x, z + 3)]
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'flowerbed', tiles })
    const planks = countItem(p.backpack, 'plank')
    const saplings = countItem(p.backpack, 'sapling')
    exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles })
    expect(s.map.floor[tiles[0]!]).toBe(Floor.Path)
    expect(countItem(p.backpack, 'plank')).toBe(planks + (TUNING.flowerbedCost.plank ?? 0))
    expect(countItem(p.backpack, 'sapling')).toBe(saplings + (TUNING.flowerbedCost.sapling ?? 0))
    expect(s.charm).toBe(0)
  })
})

describe('unlocks', () => {
  it('Notebook coins do not count as the first sale; selling at a stall does', () => {
    const sim = makeSim()
    const s = sim.getState()
    s.notebook.stats['coinsEarned'] = 10 // e.g. claimed "Chop 5 logs"
    run(sim, 10)
    expect(s.unlockedBuildings).not.toContain('cottage')
    s.notebook.stats['sold:plank'] = 4
    run(sim, 10)
    expect(s.unlockedBuildings).toContain('cottage')
  })

  it('"Start with everything unlocked" unlocks every building and job, not just land', () => {
    const s = makeSim('SANDBOX', { everythingUnlocked: true }).getState()
    expect([...s.unlockedBuildings].sort()).toEqual(Object.keys(BUILDINGS).sort())
    expect([...s.unlockedJobs].sort()).toEqual(['chopper', 'courier', 'planter', 'stallKeeper'])
    expect(s.land.owned.every(Boolean)).toBe(true)
  })

  it('building the first sawmill unlocks the carpentry bench', () => {
    const sim = makeSim()
    const s = sim.getState()
    expect(s.unlockedBuildings).not.toContain('carpentryBench')
    s.notebook.stats['built:sawmill'] = 1
    run(sim, 10)
    expect(s.unlockedBuildings).toContain('carpentryBench')
  })
})
