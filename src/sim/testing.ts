// Test helpers (only imported by *.test.ts files).
import { createSim, defaultSettings, LOCAL_PLAYER, newGame, type Sim } from './index'
import type { Command, GameState, WorldSettings } from './types'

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
