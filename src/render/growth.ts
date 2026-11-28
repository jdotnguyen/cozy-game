/** How far a recipe workplace's crop has grown, in steps (render-only; the sim only knows `progress`). */
export const GROWTH_STEPS = 12

/** 0 (nothing growing) to GROWTH_STEPS (ready to harvest) from a building's progress and its recipe's ticks. */
export function growthStep(progress: number, ticks: number): number {
  if (!(ticks > 0) || !(progress > 0)) return 0
  return Math.min(GROWTH_STEPS, Math.floor((progress / ticks) * GROWTH_STEPS))
}

/** Wheat: bare dirt, then seedlings (stage A), then the taller ears (stage B) for the second half. */
export function wheatStage(step: number): 'none' | 'A' | 'B' {
  if (step <= 0) return 'none'
  return step < GROWTH_STEPS / 2 ? 'A' : 'B'
}

/** Orchard: apples on the trees, one more per step. */
export const applesShown = (step: number): number => Math.max(0, Math.min(GROWTH_STEPS, step))
