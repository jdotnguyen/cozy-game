// Cross-feature hooks so features stay decoupled: gathering/building report player actions,
// and the workers (learning by watching) and Notebook (goal stats) features listen.
import type { SimContext } from './sim'
import type { GameState, JobKind } from './types'

type DemoListener = (s: GameState, job: JobKind, x: number, z: number, ctx: SimContext) => void
const demoListeners: DemoListener[] = []

export function onDemonstration(fn: DemoListener): void {
  demoListeners.push(fn)
}

/** The player just performed a learnable job action at (x, z). */
export function demonstrate(s: GameState, job: JobKind, x: number, z: number, ctx: SimContext): void {
  for (const l of demoListeners) l(s, job, x, z, ctx)
}

/** Increment a Notebook statistic. */
export function stat(s: GameState, key: string, n = 1): void {
  s.notebook.stats[key] = (s.notebook.stats[key] ?? 0) + n
}
