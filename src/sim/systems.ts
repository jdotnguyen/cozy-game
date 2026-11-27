// Per-tick systems, run after commands in a fixed order.
import type { SimContext } from './sim'
import type { GameState } from './types'

type System = (s: GameState, ctx: SimContext) => void

const systems: { order: number; run: System }[] = []

/** Register a per-tick system. Lower order runs first. */
export function system(order: number, run: System): void {
  systems.push({ order, run })
  systems.sort((a, b) => a.order - b.order)
}

export function runSystems(s: GameState, ctx: SimContext): void {
  for (const sys of systems) sys.run(s, ctx)
}
