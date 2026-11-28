// Notebook statistics, counted from anywhere in the sim.
import type { GameState } from './types'

/** Increment a Notebook statistic. */
export function stat(s: GameState, key: string, n = 1): void {
  s.notebook.stats[key] = (s.notebook.stats[key] ?? 0) + n
}
