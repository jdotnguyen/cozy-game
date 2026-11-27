// Drives a Sim at a fixed tick rate from variable frame times. Timers live in ticks, so
// outcomes do not depend on frame rate (game-simulation spec).
import type { Sim } from './sim'
import { TICK_HZ } from './tuning'

export interface Runner {
  /** Feed elapsed real time; runs zero or more ticks. Returns interpolation alpha in [0, 1). */
  advance(dtMs: number): number
  paused: boolean
  /** Ticks run so far by this runner. */
  readonly ticksRun: number
}

const TICK_MS = 1000 / TICK_HZ
const MAX_CATCHUP_TICKS = 10

export function createRunner(sim: Sim): Runner {
  let acc = 0
  let ticksRun = 0
  const runner: Runner = {
    paused: false,
    get ticksRun() {
      return ticksRun
    },
    advance(dtMs: number) {
      if (runner.paused) return acc / TICK_MS
      acc += Math.max(0, dtMs)
      let n = 0
      while (acc >= TICK_MS && n < MAX_CATCHUP_TICKS) {
        sim.tick()
        acc -= TICK_MS
        ticksRun++
        n++
      }
      // After a long stall (tab in background) drop the backlog instead of spiralling.
      if (n === MAX_CATCHUP_TICKS && acc >= TICK_MS) acc = 0
      return acc / TICK_MS
    },
  }
  return runner
}
