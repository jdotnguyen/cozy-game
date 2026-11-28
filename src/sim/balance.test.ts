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
      console.log(`${seed}: ${report}; level ${s.progress.level}`)
      for (const bar of BARS) {
        expect(tierOf(s.progress.best[bar]), `${bar}: ${report}`).toBeGreaterThanOrEqual(1)
        expect(tierOf(s.progress.best[bar]), `${bar}: ${report}`).toBeLessThan(3)
      }
    }, 300_000)
  }
})
