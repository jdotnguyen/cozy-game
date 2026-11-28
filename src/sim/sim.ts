// The simulation: commands in, state out, fixed 20 Hz tick (design.md, Decision 2).
import { applyCommand } from './commands'
import { runSystems } from './systems'
import type { Command, GameState, SimEvent } from './types'

export interface SimContext {
  emit(e: SimEvent): void
}

export interface Sim {
  /** Queue a command; it is applied at the start of the next tick. */
  submit(cmd: Command): void
  /** Advance one fixed tick. */
  tick(): void
  /** Apply queued commands now without advancing time (used while paused, e.g. from Settings). */
  flush(): void
  getState(): GameState
  /** Called after every tick. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Events emitted since the last drain (audio, effects, notices). */
  drainEvents(): SimEvent[]
}

export function createSim(state: GameState): Sim {
  const queue: Command[] = []
  const listeners = new Set<() => void>()
  let events: SimEvent[] = []
  const ctx: SimContext = { emit: (e) => events.push(e) }
  const applyQueued = () => {
    const cmds = queue.splice(0, queue.length)
    for (const cmd of cmds) {
      let reason: string | void
      try {
        reason = applyCommand(state, cmd, ctx)
      } catch {
        // A malformed command (for example from a co-op guest) must never stop the town.
        // Handlers validate before they mutate, so a throw leaves state as it was.
        reason = 'That didn’t work'
      }
      if (reason) ctx.emit({ type: 'rejected', playerId: cmd.playerId, command: cmd.type, reason })
    }
  }

  return {
    submit(cmd) {
      queue.push(cmd)
    },
    tick() {
      applyQueued()
      runSystems(state, ctx)
      state.tick++
      for (const l of listeners) l()
    },
    flush() {
      if (!queue.length) return
      applyQueued()
      for (const l of listeners) l()
    },
    getState() {
      return state
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    drainEvents() {
      const out = events
      events = []
      return out
    },
  }
}

/** Serialise state deterministically (used by saves and replay tests). */
export function serialize(state: GameState): string {
  return JSON.stringify(state)
}

export function deserialize(json: string): GameState {
  return JSON.parse(json) as GameState
}
