// End-to-end check of the town's loop through commands only (teleporting the player next to each
// target instead of walking). Proves the unlock chain can be completed from a fresh town with no
// coins and no Notebook rewards: chop -> sawmill (standing to saw) -> stall -> sell -> cottage ->
// a resident is hired -> forester's hut -> courier post -> townhouse -> the town earns coins on its
// own for a day -> craft -> request board -> fulfil -> buy land.
import { describe, expect, it } from 'vitest'
import { BUILDINGS } from './buildings'
import { GOALS } from './features/notebook'
import { buyableAreas, landPrice } from './features/land'
import { countItem } from './inventory'
import { build, chopLogs, exec, makeSim, P, pickAllPiles, player, rejection, run, standNear, use } from './testing'
import { TUNING } from './tuning'
import { RECIPES } from './features/recipes'
import type { BuildingEntity, ResidentEntity } from './types'
import { crossedTime } from './time'
import { isOwned, isWalkable, tileIndex } from './world'
import { placementProblem } from './features/building'

describe('the town loop', () => {
  it('can be completed from a fresh town with no coins', () => {
    const sim = makeSim('SLICE-1')
    const s = sim.getState()
    const p = player(s)
    expect(s.coins).toBe(0)

    /** Load the sawmill and stand beside it while it saws, then collect the planks. */
    // (Once the town has workers, they may carry fresh planks off to storage or the stall, so keep
    // sawing until the backpack holds what we came for.)
    const saw = (mill: BuildingEntity, logs: number) => {
      const want = countItem(p.backpack, 'plank') + logs * TUNING.planksPerLog
      for (let k = 0; k < 6 && countItem(p.backpack, 'plank') < want; k++) {
        chopLogs(sim, logs)
        use(sim, mill)
        run(sim, TUNING.sawmillTicksPerLog * logs + 5) // the player stays beside it: it saws
        use(sim, mill)
      }
    }
    const mine = (n: number) => {
      const rock = Object.values(s.entities).find((e) => e.kind === 'rock')!
      for (let i = 0; i < n * TUNING.hitsPerStone; i++) use(sim, rock)
      pickAllPiles(sim)
    }

    // 1. Chop wood and build a sawmill.
    chopLogs(sim, BUILDINGS.sawmill.cost.log as number)
    const mill = build(sim, 'sawmill')

    // 2. A market stall, then saw planks by hand: the sawmill only saws while someone is there.
    chopLogs(sim, BUILDINGS.marketStall.cost.log as number)
    const stall = build(sim, 'marketStall')
    chopLogs(sim, 20)
    use(sim, mill)
    p.x = s.map.spawnX - 20.5 // walk away: it waits
    run(sim, TUNING.sawmillTicksPerLog * 5)
    expect(mill.planksOut).toBe(0)
    use(sim, mill)
    run(sim, TUNING.sawmillTicksPerLog * 20 + 5)
    use(sim, mill)
    expect(countItem(p.backpack, 'plank')).toBeGreaterThanOrEqual(40)

    // 3. Sell some planks (unlocks cottages).
    p.activeSlot = p.backpack.findIndex((sl) => sl?.item === 'plank')
    const keep = countItem(p.backpack, 'plank')
    use(sim, stall)
    expect(s.coins).toBe(keep * 3)
    run(sim, 10)
    expect(s.unlockedBuildings).toContain('cottage')

    // 4. Planks and stone for a cottage. Its resident arrives along the road.
    saw(mill, 10)
    mine(4)
    build(sim, 'cottage')
    run(sim, 2)
    const res = Object.values(s.entities).find((e): e is ResidentEntity => e.kind === 'resident')!
    expect(res).toBeTruthy()
    run(sim, 10)
    expect(s.unlockedBuildings).toEqual(expect.arrayContaining(['foresterHut', 'courierPost', 'townhouse']))

    // 5. A forester's hut among the trees: the resident is hired once the demand is clear.
    chopLogs(sim, BUILDINGS.foresterHut.cost.log as number)
    build(sim, 'foresterHut')
    for (let i = 0; i < 20 * 120 && !res.workplaceId; i++) sim.tick()
    expect(res.workplaceId).not.toBeNull()

    // 6. A courier post and a townhouse (two more residents).
    saw(mill, 6)
    mine(2)
    build(sim, 'courierPost')
    saw(mill, 15)
    mine(8)
    build(sim, 'townhouse')
    run(sim, 2)
    expect(Object.values(s.entities).filter((e) => e.kind === 'resident')).toHaveLength(3)

    // A crate for surplus, and one forester is enough: with three residents for four workplaces,
    // the player manages who works where (the jobs board's Close lowers a staff limit).
    chopLogs(sim, BUILDINGS.crate.cost.log as number)
    build(sim, 'crate')
    const hut = Object.values(s.entities).find((e): e is BuildingEntity => e.kind === 'building' && e.type === 'foresterHut')!
    expect(rejection(exec(sim, { type: 'setStaffLimit', playerId: P, workplaceId: hut.id, limit: 1 }))).toBeUndefined()

    // 7. Leave the town alone for a day: it chops, saws, delivers and sells on its own.
    for (const sl of p.backpack) if (sl?.item === 'plank') sl.qty = Math.min(sl.qty, 20)
    p.x = s.map.spawnX - 20.5
    p.z = s.map.spawnZ - 20.5
    // The spare worker goes where demand is (here the courier post first, then the stall at the
    // next morning's rebalance), and the town sells on its own across a full day.
    const before = s.coins
    run(sim, TUNING.dayTicks)
    while (!crossedTime(s, TUNING.dawnAt)) sim.tick()
    run(sim, TUNING.dayTicks / 4)
    expect(s.coins, 'coins earned with nobody at the stall').toBeGreaterThan(before)

    // 8. Carpentry bench (unlocked by the sawmill), craft decorations, request board.
    saw(mill, 20)
    const bench = build(sim, 'carpentryBench')
    for (const item of ['birdhouse', 'bench', 'fence', 'fence', 'bench', 'birdhouse'] as const) {
      standNear(s, bench)
      exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item })
      run(sim, TUNING.recipes[item].ticks + 2)
    }
    run(sim, 10)
    expect(s.unlockedBuildings).toContain('requestBoard')
    saw(mill, 4)
    const board = build(sim, 'requestBoard')
    run(sim, 5)
    const doable = board.requests.find((r) => countItem(p.backpack, r.item) >= r.qty)
    expect(doable, 'a request we can fill').toBeTruthy()
    standNear(s, board)
    exec(sim, { type: 'fulfilRequest', playerId: P, boardId: board.id, requestId: doable!.id })
    expect(s.notebook.stats['requestsFulfilled']).toBe(1)

    // 9. Buy land with the coins earned.
    while (s.coins < landPrice(s)) {
      const sell = p.backpack.findIndex((sl) => sl && sl.item !== 'sapling' && sl.item !== 'sawdust')
      if (sell < 0) break
      p.activeSlot = sell
      use(sim, stall)
    }
    expect(rejection(exec(sim, { type: 'buyArea', playerId: P, area: buyableAreas(s)[0]! }))).toBeUndefined()

    // 10. Paths and flowerbeds, three decorations by the Town Square, and a fourth worker.
    saw(mill, 16)
    for (let k = 0; k < 3; k++) mine(5)
    for (let k = 0; k < 40 && countItem(p.backpack, 'sapling') < 5; k++) chopLogs(sim, countItem(p.backpack, 'log') + 3)
    const free: number[] = []
    for (let r = 3; r < 20 && free.length < 15; r++) {
      for (let dz = -r; dz <= r && free.length < 15; dz++) for (let dx = -r; dx <= r && free.length < 15; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
        const x = s.map.spawnX + dx
        const z = s.map.spawnZ + dz
        const i = tileIndex(s, x, z)
        if (!s.map.occupant[i] && s.map.floor[i] === 0 && isWalkable(s, x, z) && isOwned(s, x, z)) free.push(i)
      }
    }
    expect(rejection(exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles: free.slice(0, 10) }))).toBeUndefined()
    expect(rejection(exec(sim, { type: 'paintFloor', playerId: P, floor: 'flowerbed', tiles: free.slice(10, 15) }))).toBeUndefined()
    for (let k = 0; k < 3; k++) {
      standNear(s, bench)
      exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item: 'fence' })
      run(sim, TUNING.recipes.fence.ticks + 2)
    }
    const sq = s.entities[s.town.squareId!] as BuildingEntity
    let placed = 0
    for (let dz = -2; dz <= 4 && placed < 3; dz++) for (let dx = -2; dx <= 4 && placed < 3; dx++) {
      if (dx >= 0 && dx < 3 && dz >= 0 && dz < 3) continue
      if (placementProblem(s, 'fence', sq.x + dx, sq.z + dz, 0)) continue
      if (!rejection(exec(sim, { type: 'placeBlueprint', playerId: P, building: 'fence', x: sq.x + dx, z: sq.z + dz, rot: 0 }))) placed++
    }
    expect(placed).toBe(3)
    expect(rejection(exec(sim, { type: 'setStaffLimit', playerId: P, workplaceId: hut.id, limit: 2 }))).toBeUndefined()
    build(sim, 'cottage')
    const working = () => Object.values(s.entities).filter((e) => e.kind === 'resident' && e.workplaceId).length
    for (let i = 0; i < TUNING.dayTicks && working() < 4; i++) sim.tick()
    expect(working()).toBe(4)

    // 11. A wheat field and a bakery (unlocked by the first sale), worked by hand: bake 10 bread.
    saw(mill, 12)
    mine(5)
    const field = build(sim, 'wheatField')
    const bakery = build(sim, 'bakery')
    for (let k = 0; k < 20 && (s.notebook.stats['made:bread'] ?? 0) < 10; k++) {
      standNear(s, field)
      run(sim, RECIPES.wheat.ticks + 2) // the mayor beside the field: it grows
      use(sim, field) // take the wheat
      use(sim, bakery) // put it in
      run(sim, RECIPES.bread.ticks * 2 + 4) // the mayor beside the bakery: it bakes
      use(sim, bakery) // take the bread
    }
    expect(s.notebook.stats['made:bread']).toBeGreaterThanOrEqual(10)

    // Every Notebook goal is achievable in this run.
    run(sim, 10)
    expect(GOALS.filter((g) => !s.notebook.completed[g.id]).map((g) => g.id)).toEqual([])
  }, 120_000)
})
