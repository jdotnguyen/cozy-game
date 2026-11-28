// The first-session balance test (town-progression spec "Tier 1 in the first session"; design.md,
// Decision 2; task 3.6). A starter town is played for 40 minutes by following the Notebook's goals,
// claiming each as it completes, through commands only (the mayor teleports next to each target).
// Every bar must reach tier 1, and none tier 3.
import { describe, expect, it } from 'vitest'
import { placementProblem } from './features/building'
import { GOALS } from './features/notebook'
import { tierOf } from './features/progression'
import { countItem } from './inventory'
import { createSim, defaultSettings, newGame } from './index'
import { makeBuilding } from './construct'
import { townSquare } from './square'
import { build, chopLogs, exec, P, pickAllPiles, player, rejection, run, standNear, use, type TestSim } from './testing'
import { secs, TUNING } from './tuning'
import { BARS, Floor, type BuildingEntity, type GameState } from './types'
import { isOwned, isWalkable, tileIndex } from './world'

const SESSION = secs(40 * 60)

function claimAll(sim: TestSim) {
  const s = sim.getState()
  for (const g of GOALS) if (s.notebook.completed[g.id] && !s.notebook.claimed[g.id]) exec(sim, { type: 'claimGoal', playerId: P, goalId: g.id })
}

/** Free, owned, floorless, walkable tiles spiralling out from a point. */
function freeTiles(s: GameState, cx: number, cz: number, n: number, from = 2): number[] {
  const out: number[] = []
  for (let r = from; r < 30 && out.length < n; r++) {
    for (let dz = -r; dz <= r && out.length < n; dz++) for (let dx = -r; dx <= r && out.length < n; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
      const x = cx + dx
      const z = cz + dz
      const i = tileIndex(s, x, z)
      if (!s.map.occupant[i] && s.map.floor[i] === Floor.None && isWalkable(s, x, z) && isOwned(s, x, z)) out.push(i)
    }
  }
  return out
}

function mine(sim: TestSim, n: number) {
  const s = sim.getState()
  for (let k = 0; k < n * TUNING.hitsPerStone; k++) {
    const rock = Object.values(s.entities).find((e) => e.kind === 'rock')
    if (!rock) break
    use(sim, rock)
  }
  pickAllPiles(sim)
}

/** Load logs into the sawmill and stand by it until it has sawn them, then take the planks. */
function saw(sim: TestSim, mill: BuildingEntity, planks: number) {
  const s = sim.getState()
  const p = player(s)
  for (let k = 0; k < 8 && countItem(p.backpack, 'plank') < planks; k++) {
    chopLogs(sim, Math.ceil((planks - countItem(p.backpack, 'plank')) / TUNING.planksPerLog))
    use(sim, mill)
    run(sim, TUNING.sawmillTicksPerLog * 12)
    use(sim, mill)
  }
}

function session(seed: string) {
  const sim = createSim(newGame({ ...defaultSettings(seed), starterTown: true }))
  const s = sim.getState()
  const p = player(s)
  const step = () => { claimAll(sim); run(sim, 20) }
  const mill = Object.values(s.entities).find((e): e is BuildingEntity => e.kind === 'building' && e.type === 'sawmill')!
  const stall = Object.values(s.entities).find((e): e is BuildingEntity => e.kind === 'building' && e.type === 'marketStall')!
  const sq = townSquare(s)!

  // 1. Chop 5 logs.
  chopLogs(sim, 5)
  step()
  // 2. Sell 10 planks.
  saw(sim, mill, 12)
  p.activeSlot = p.backpack.findIndex((sl) => sl?.item === 'plank')
  use(sim, stall)
  step()
  // 3. Build a cottage.
  saw(sim, mill, 16)
  mine(sim, 14)
  build(sim, 'cottage')
  step()
  // 4. Paint 10 path tiles.
  exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles: freeTiles(s, sq.x + 1, sq.z + 1, 10, 4) })
  step()
  // 5. A carpentry bench, then craft a bench, a birdhouse and a fence.
  saw(sim, mill, 8)
  const bench = build(sim, 'carpentryBench')
  saw(sim, mill, 12)
  for (const item of ['bench', 'birdhouse', 'fence', 'bench'] as const) {
    standNear(s, bench)
    exec(sim, { type: 'craft', playerId: P, benchId: bench.id, item })
    run(sim, TUNING.recipes[item].ticks + 2)
  }
  step()
  // 6. Five flowerbeds (planks and saplings).
  saw(sim, mill, 5)
  for (let k = 0; k < 30 && countItem(p.backpack, 'sapling') < 5; k++) chopLogs(sim, countItem(p.backpack, 'log') + 3)
  exec(sim, { type: 'paintFloor', playerId: P, floor: 'flowerbed', tiles: freeTiles(s, sq.x + 1, sq.z + 1, 5, 5) })
  step()
  // 7. Decorate the square with what was crafted.
  for (const item of ['bench', 'birdhouse', 'fence'] as const) {
    let done = false
    for (let dz = -3; dz <= 5 && !done; dz++) for (let dx = -3; dx <= 5 && !done; dx++) {
      if (dx >= 0 && dx < 3 && dz >= 0 && dz < 3) continue
      if (placementProblem(s, item, sq.x + dx, sq.z + dz, 0)) continue
      done = !rejection(exec(sim, { type: 'placeBlueprint', playerId: P, building: item, x: sq.x + dx, z: sq.z + dz, rot: 0 }))
    }
  }
  step()
  // 8. A request board's request, with the last bench.
  const board = Object.values(s.entities).find((e): e is BuildingEntity => e.kind === 'building' && e.type === 'requestBoard')!
  const doable = board.requests.find((r) => countItem(p.backpack, r.item) >= r.qty)
  if (doable) {
    standNear(s, board)
    exec(sim, { type: 'fulfilRequest', playerId: P, boardId: board.id, requestId: doable.id })
  }
  step()

  // The rest of the 40 minutes: the town runs, and goals are claimed as they complete.
  while (s.tick < SESSION) {
    run(sim, secs(10))
    claimAll(sim)
  }
  return s
}

describe('first-session balance', () => {
  for (const seed of ['BALANCE-1', 'BALANCE-2', 'BALANCE-3']) {
    it(`Scripted first session (${seed}): tier 1 in every bar within 40 minutes, tier 3 in none`, () => {
      const s = session(seed)
      const report = BARS.map((b) => `${b} ${Math.floor(s.progress.best[b])}`).join(', ')
      const fromVisitors = (s.notebook.stats.visitors ?? 0) + (s.notebook.stats.visitorsServed ?? 0)
      console.log(`${seed}: ${report}; level ${s.progress.level}; visitors ${s.notebook.stats.visitors ?? 0}, served ${s.notebook.stats.visitorsServed ?? 0}, Tourism from visitors ${fromVisitors}`)
      // Visitors are Tourism's biggest single source (visitors-and-chains, task 5.1).
      expect(fromVisitors, report).toBeGreaterThanOrEqual(0.4 * s.progress.best.tourism)
      for (const bar of BARS) {
        expect(tierOf(s.progress.best[bar]), `${bar}: ${report}`).toBeGreaterThanOrEqual(1)
        expect(tierOf(s.progress.best[bar]), `${bar}: ${report}`).toBeLessThan(3)
      }
    }, 300_000)
  }
})

// ---------------------------------------------------------------------------------------------
// visitors-and-chains tasks 5.1 and 5.2.

describe('visitors and chains', () => {
  it('a starter town that adds a wheat field, a bakery and homes for their staff serves visitors by day 2', () => {
    const s = newGame({ ...defaultSettings('BALANCE-BREAD'), starterTown: true })
    const sim = createSim(s)
    const sq = townSquare(s)!
    const spots: [BuildingEntity['type'], number, number][] = [
      ['wheatField', -14, 8], ['bakery', -9, 8], ['cottage', -14, -10], ['cottage', -10, -10], ['cottage', -6, -10],
    ]
    for (const [type, dx, dz] of spots) {
      const x = sq.x + dx
      const z = sq.z + dz
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const k = tileIndex(s, x + i, z + j)
        const id = s.map.occupant[k]
        if (id && s.entities[id]?.kind === 'tree') { delete s.entities[id]; s.map.occupant[k] = '' }
        s.map.terrain[k] = 0
      }
      makeBuilding(s, type, x, z)
    }
    s.navVersion++
    const dayTwo = 2 * TUNING.dayTicks
    for (let i = 0; i < dayTwo && !(s.notebook.stats.visitorsServed ?? 0); i++) sim.tick()
    expect(s.notebook.stats['made:bread'] ?? 0, 'bread baked').toBeGreaterThan(0)
    expect(s.notebook.stats.visitorsServed ?? 0, 'visitors served by day 2').toBeGreaterThan(0)
  }, 300_000)

  it('Perf: 20 visitors and 10 residents run a real minute of play (1,200 ticks) in under 3 s headless', () => {
    const s = newGame({ ...defaultSettings('BALANCE-PERF'), starterTown: true })
    const sim = createSim(s)
    const sq = townSquare(s)!
    s.settings.rules.maxVisitors = 20
    for (let k = 0; k < 4; k++) {
      const x = sq.x - 16 + k * 4
      const z = sq.z - 12
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
        const t = tileIndex(s, x + i, z + j)
        const id = s.map.occupant[t]
        if (id && s.entities[id]?.kind === 'tree') { delete s.entities[id]; s.map.occupant[t] = '' }
      }
      makeBuilding(s, 'townhouse', x, z)
    }
    s.navVersion++
    run(sim, 20) // residents move in
    // Twenty visitors arriving at once through the road, each with a full visit ahead of them.
    const entry = s.town.roadEntry ?? tileIndex(s, sq.x, sq.z)
    for (let k = 0; k < 20; k++) {
      const id = `e${s.nextId++}`
      s.entities[id] = {
        id, kind: 'visitor', x: (entry % s.map.w) + 0.5, z: Math.floor(entry / s.map.w) + 0.5, facing: 0, look: k % 8,
        gateway: 'road', wants: ['bread'], bought: [], missed: [], arrived: s.tick, step: 'toSquare', task: null, moving: false, acting: 0,
      }
    }
    const t0 = performance.now()
    run(sim, 1200)
    const ms = performance.now() - t0
    const count = (kind: string) => Object.values(s.entities).filter((e) => e.kind === kind).length
    console.log(`perf: 20 visitors at the start, ${count('resident')} residents, 1200 ticks in ${ms.toFixed(0)} ms`)
    expect(count('resident')).toBeGreaterThanOrEqual(10)
    expect(ms).toBeLessThan(3000)
  }, 120_000)
})
