// Test helpers (only imported by *.test.ts files).
import { createSim, defaultSettings, LOCAL_PLAYER, newGame, type Sim } from './index'
import { makeBuilding } from './construct'
import { spawnResident } from './features/workers'
import { DAY_START } from './time'
import { TUNING } from './tuning'
import { BUILDINGS } from './buildings'
import { countItem } from './inventory'
import type { BlueprintEntity, BuildingEntity, BuildingType, Command, Entity, GameState, ResidentEntity, TreeEntity, WorldSettings } from './types'
import { addEntity, distanceToEntity, isWalkable, newId, tileIndex } from './world'

export const P = LOCAL_PLAYER

export function makeSim(seed = 'TEST-1', overrides: Partial<WorldSettings> = {}): Sim {
  return createSim(newGame({ ...defaultSettings(seed), ...overrides }))
}

export function run(sim: Sim, ticks: number): void {
  for (let i = 0; i < ticks; i++) sim.tick()
}

export function exec(sim: Sim, cmd: Command): ReturnType<Sim['drainEvents']> {
  sim.drainEvents()
  sim.submit(cmd)
  sim.tick()
  return sim.drainEvents()
}

export function rejection(events: ReturnType<Sim['drainEvents']>): string | undefined {
  const r = events.find((e) => e.type === 'rejected')
  return r && r.type === 'rejected' ? r.reason : undefined
}

export function player(s: GameState) {
  const p = s.players[P]
  if (!p) throw new Error('no local player')
  return p
}

export const ctx = { emit: () => {} }

/**
 * A blank, fully owned, walkable small town: no trees, rocks, square or road. The player stands
 * in the far corner so they never work a building by accident.
 */
export function blankTown(seed = 'BLANK') {
  const sim = makeSim(seed, { size: 'small', everythingUnlocked: true })
  const s = sim.getState()
  s.entities = {}
  s.map.occupant.fill('')
  s.map.terrain.fill(0)
  s.map.floor.fill(0)
  s.town = { squareId: null, roadEntry: null }
  s.vacancies = []
  s.deliveries = []
  const p = player(s)
  p.x = 62.5
  p.z = 62.5
  return { sim, s, p }
}

/** Jump the clock to a time of day (0 = midnight, 0.5 = noon). */
export function atTime(s: GameState, frac: number): void {
  s.tick = Math.round(((((frac - DAY_START) % 1) + 1) % 1) * TUNING.dayTicks)
}

/** A resident living in a new cottage along the top edge, standing at (x, z). */
export function addResident(s: GameState, x: number, z: number): ResidentEntity {
  const k = s.residentsArrived
  const home = makeBuilding(s, 'cottage', 1 + (k % 12) * 5, 1 + Math.floor(k / 12) * 4)
  const r = spawnResident(s, home, ctx)
  r.x = x
  r.z = z
  r.task = { t: 'idle', reason: '', wait: 1 }
  return r
}

export function addTree(s: GameState, x: number, z: number): TreeEntity {
  return addEntity<TreeEntity>(s, { id: newId(s), kind: 'tree', x, z, stage: 'tree', hp: TUNING.chopsPerTree, grow: 0, growTotal: 0, planted: false, variant: 0 })
}

// ---------------------------------------------------------------------------------------------
// Playing through commands, teleporting the mayor next to each target (slice and balance tests).

export type TestSim = Sim

export function standNear(s: GameState, e: Entity) {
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

export function use(sim: TestSim, e: Entity): string | undefined {
  const s = sim.getState()
  standNear(s, e)
  player(s).cooldown = 0
  return rejection(exec(sim, { type: 'interact', playerId: P, targetId: e.id }))
}

export function pickAllPiles(sim: TestSim) {
  const s = sim.getState()
  for (const e of Object.values(s.entities)) if (e.kind === 'pile') use(sim, e)
}

export function chopLogs(sim: TestSim, want: number) {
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

export function freeSpot(s: GameState, type: BuildingType): [number, number] {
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

export function build(sim: TestSim, type: BuildingType): BuildingEntity {
  const s = sim.getState()
  const [x, z] = freeSpot(s, type)
  const r = rejection(exec(sim, { type: 'placeBlueprint', playerId: P, building: type, x, z, rot: 0 }))
  if (r) throw new Error(`place ${type}: ${r}`)
  const bp = Object.values(s.entities).find((e): e is BlueprintEntity => e.kind === 'blueprint' && e.type === type)!
  use(sim, bp)
  run(sim, BUILDINGS[type].buildTicks + 5)
  const b = s.entities[bp.id]
  if (b?.kind !== 'building') throw new Error(`${type} not finished`)
  return b as BuildingEntity
}

