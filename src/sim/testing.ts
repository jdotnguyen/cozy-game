// Test helpers (only imported by *.test.ts files).
import { createSim, defaultSettings, LOCAL_PLAYER, newGame, type Sim } from './index'
import { makeBuilding } from './construct'
import { spawnResident } from './features/workers'
import { DAY_START } from './time'
import { TUNING } from './tuning'
import type { Command, GameState, ResidentEntity, TreeEntity, WorldSettings } from './types'
import { addEntity, newId } from './world'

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
