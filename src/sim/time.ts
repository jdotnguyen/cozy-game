// Time of day (day-night-cycle spec). Derived from the tick count, so it never needs saving and
// never affects yields, speeds or prices: only lighting, mood and scheduled quirks read it.
import { TUNING } from './tuning'
import type { GameState } from './types'

/** Day starts in the morning (07:12) so a new town opens in daylight. */
export const DAY_START = 0.3

/** Time of day in [0, 1): 0 = midnight, 0.5 = noon. */
export function timeOfDay(s: GameState): number {
  return (s.tick / TUNING.dayTicks + DAY_START) % 1
}

export function dayNumber(s: GameState): number {
  return Math.floor(s.tick / TUNING.dayTicks + DAY_START) + 1
}

export type Phase = 'night' | 'dawn' | 'day' | 'dusk'

export function phaseOf(t: number): Phase {
  if (t < TUNING.dawnAt - 0.04 || t >= TUNING.duskAt + 0.06) return 'night'
  if (t < TUNING.dawnAt + 0.04) return 'dawn'
  if (t < TUNING.duskAt) return 'day'
  return 'dusk'
}

export function clockText(t: number): string {
  const mins = Math.floor(t * 24 * 60)
  const h = Math.floor(mins / 60)
  const m = Math.floor((mins % 60) / 10) * 10
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function timeOfDayAt(tick: number): number {
  return (tick / TUNING.dayTicks + DAY_START) % 1
}

/** Townsfolk work from dawn until dusk (workers spec, Daily routine). */
export function isWorkday(s: GameState): boolean {
  const t = timeOfDay(s)
  return t >= TUNING.dawnAt && t < TUNING.duskAt
}

/** Did the time of day reach `frac` on this tick (0 = midnight)? */
export function crossedTime(s: GameState, frac: number): boolean {
  if (s.tick === 0) return false
  const prev = timeOfDayAt(s.tick - 1)
  const now = timeOfDay(s)
  return prev <= now ? prev < frac && frac <= now : frac > prev || frac <= now
}
