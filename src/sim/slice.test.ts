// End-to-end check of the slice loop through commands only (teleporting the player next to each
// target instead of walking). Proves the unlock chain can be completed from a fresh town with no
// coins and no Notebook rewards: chop -> sawmill -> stall -> sell -> cottage -> teach a job ->
// craft -> request board -> fulfil -> buy land.
import { describe, expect, it } from 'vitest'
import { BUILDINGS } from './buildings'
import { GOALS } from './features/notebook'
import { buyableAreas, landPrice } from './features/land'
import { countItem } from './inventory'
import { exec, makeSim, P, player, rejection, run } from './testing'
import { TUNING } from './tuning'
import type { BlueprintEntity, BuildingEntity, BuildingType, Entity, GameState, ResidentEntity, TreeEntity } from './types'
import { distanceToEntity, isWalkable, tileIndex } from './world'

type Sim = ReturnType<typeof makeSim>

function standNear(s: GameState, e: Entity) {
  const p = player(s)
  const cx = e.kind === 'building' || e.kind === 'blueprint' ? e.x : (e as TreeEntity).x
  const cz = e.kind === 'building' || e.kind === 'blueprint' ? e.z : (e as TreeEntity).z
  for (let r = 1; r < 6; r++) {
    for (let dz = -r; dz <= r + 3; dz++) {
      for (let dx = -r; dx <= r + 3; dx++) {
        const x = cx + dx
        const z = cz + dz
        if (!isWalkable(s, x, z)) continue
        p.x = x + 0.5
        p.z = z + 0.5
        if (distanceToEntity(e, p.x, p.z) <= TUNING.interactReach - 0.2) return
      }
    }
  }
  throw new Error('nowhere to stand')
}

function use(sim: Sim, e: Entity): string | undefined {
  const s = sim.getState()
  standNear(s, e)
  player(s).cooldown = 0
  return rejection(exec(sim, { type: 'interact', playerId: P, targetId: e.id }))
}

function pickAllPiles(sim: Sim) {
  const s = sim.getState()
  for (const e of Object.values(s.entities)) if (e.kind === 'pile') use(sim, e)
}

function chopLogs(sim: Sim, want: number) {
  const s = sim.getState()
  let guard = 0
  while (countItem(player(s).backpack, 'log') < want && guard++ < 200) {
    const p = player(s)
    const tree = Object.values(s.entities)
      .filter((e): e is TreeEntity => e.kind === 'tree' && e.stage === 'tree')
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]!
    for (let i = 0; i < TUNING.chopsPerTree; i++) use(sim, tree)
    pickAllPiles(sim)
  }
}

function freeSpot(s: GameState, type: BuildingType): [number, number] {
  const [w, d] = BUILDINGS[type].size
  const { spawnX, spawnZ } = s.map
  for (let r = 2; r < 14; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = spawnX + dx
        const z = spawnZ + dz
        let ok = true
        for (let j = -1; j <= d && ok; j++) for (let i = -1; i <= w && ok; i++) {
          const ti = tileIndex(s, x + i, z + j)
          if (s.map.occupant[ti] || !isWalkable(s, x + i, z + j)) ok = false
        }
        const p = player(s)
        if (ok && !(p.x > x - 1 && p.x < x + w + 1 && p.z > z - 1 && p.z < z + d + 1)) return [x, z]
      }
    }
  }
  throw new Error('no space')
}

function build(sim: Sim, type: BuildingType): BuildingEntity {
  const s = sim.getState()
  const [x, z] = freeSpot(s, type)
  const r = rejection(exec(sim, { type: 'placeBlueprint', playerId: P, building: type, x, z, rot: 0 }))
  expect(r, `place ${type}`).toBeUndefined()
  const bp = Object.values(s.entities).find((e): e is BlueprintEntity => e.kind === 'blueprint' && e.type === type)!
  use(sim, bp)
  run(sim, BUILDINGS[type].buildTicks + 5)
  const b = s.entities[bp.id]
  expect(b?.kind, `${type} finished`).toBe('building')
  return b as BuildingEntity
}

describe('the slice loop', () => {
  it('can be completed from a fresh town with no coins', () => {
    const sim = makeSim('SLICE-1')
    const s = sim.getState()
    expect(s.coins).toBe(0)

    // 1. Chop wood and build a sawmill.
    chopLogs(sim, BUILDINGS.sawmill.cost.log as number)
    const mill = build(sim, 'sawmill')

    // 2. More logs: market stall, then saw planks.
    chopLogs(sim, (BUILDINGS.marketStall.cost.log as number) + 20)
    const stall = build(sim, 'marketStall')
    expect(use(sim, mill)).toBeUndefined()
    run(sim, TUNING.sawmillTicksPerLog * 22)
    use(sim, mill)
    expect(countItem(player(s).backpack, 'plank')).toBeGreaterThanOrEqual(40)

    // 3. Sell some planks (unlocks cottages).
    const p = player(s)
    p.activeSlot = p.backpack.findIndex((sl) => sl?.item === 'plank')
    const keep = countItem(p.backpack, 'plank')
    use(sim, stall)
    expect(s.coins).toBe(keep * 3)
    run(sim, 10)
    expect(s.unlockedBuildings).toContain('cottage')

    // 4. Re-supply planks, mine stone, build a cottage.
    chopLogs(sim, 30)
    use(sim, mill)
    run(sim, TUNING.sawmillTicksPerLog * 30 + 5)
    use(sim, mill)
    const rock = Object.values(s.entities).find((e) => e.kind === 'rock')!
    for (let i = 0; i < 12; i++) use(sim, rock)
    pickAllPiles(sim)
    expect(countItem(p.backpack, 'stone')).toBeGreaterThanOrEqual(4)
    build(sim, 'cottage')
    run(sim, 2)
    const res = Object.values(s.entities).find((e): e is ResidentEntity => e.kind === 'resident')!
    expect(res).toBeTruthy()

    // 5. Teach the resident to chop (they watch three trees fall nearby).
    let taught = 0
    while (!res.offer && taught++ < 20) {
      const near = Object.values(s.entities)
        .filter((e): e is TreeEntity => e.kind === 'tree' && e.stage === 'tree')
        .sort((a, b) => Math.hypot(a.x - res.x, a.z - res.z) - Math.hypot(b.x - res.x, b.z - res.z))[0]!
      res.x = near.x + 0.5
      res.z = near.z + 2.5
      res.task = { t: 'idle', reason: '', wait: 1000 }
      for (let i = 0; i < TUNING.chopsPerTree; i++) use(sim, near)
    }
    expect(res.offer).toBe('chopper')
    use(sim, res)
    expect(res.job?.kind).toBe('chopper')

    // 6. Carpentry bench (unlocked by the sawmill), craft decorations, request board.
    const bench = build(sim, 'carpentryBench')
    for (const item of ['birdhouse', 'bench', 'fence', 'fence', 'bench', 'birdhouse'] as const) {
      standNear(s, bench)
      exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item })
      run(sim, TUNING.recipes[item].ticks + 2)
    }
    run(sim, 10)
    expect(s.unlockedBuildings).toContain('requestBoard')
    const board = build(sim, 'requestBoard')
    run(sim, 5)
    const doable = board.requests.find((r) => countItem(p.backpack, r.item) >= r.qty)
    expect(doable, 'a request we can fill').toBeTruthy()
    standNear(s, board)
    exec(sim, { type: 'fulfilRequest', playerId: P, boardId: board.id, requestId: doable!.id })
    expect(s.notebook.stats['requestsFulfilled']).toBe(1)

    // 7. Buy land with the coins earned.
    while (s.coins < landPrice(s)) {
      const sell = p.backpack.findIndex((sl) => sl && sl.item !== 'sapling' && sl.item !== 'sawdust')
      if (sell < 0) break
      p.activeSlot = sell
      use(sim, stall)
    }
    expect(rejection(exec(sim, { type: 'buyArea', playerId: P, area: buyableAreas(s)[0]! }))).toBeUndefined()

    // Every Notebook goal is achievable in this run.
    run(sim, 10)
    expect(GOALS.filter((g) => !s.notebook.completed[g.id]).map((g) => g.id)).toEqual([])
  }, 60_000)
})
