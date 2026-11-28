// Where the tracked goal's target is in the world, for the tint and the edge arrows (objective-tracking
// spec). Pure: reads sim state only.
import type { GameState } from '../sim'
import { goalTarget } from './tracking'

export interface WorldRect {
  id: string
  /** Min corner and size in tiles. */
  x: number
  z: number
  w: number
  d: number
}

/** The footprint of the tracked goal's entity target; null for build/tool/jobs targets and when nothing is tracked. */
export function trackedRect(s: GameState, goalId: string | null, playerId: string): WorldRect | null {
  if (!goalId) return null
  const t = goalTarget(s, goalId, playerId)
  if (!t || t.kind !== 'entity') return null
  const e = s.entities[t.id]
  if (!e) return null
  if (e.kind === 'building' || e.kind === 'blueprint') return { id: e.id, x: e.x, z: e.z, w: e.w, d: e.d }
  if (e.kind === 'tree' || e.kind === 'rock') return { id: e.id, x: e.x, z: e.z, w: 1, d: 1 }
  return { id: e.id, x: e.x - 0.5, z: e.z - 0.5, w: 1, d: 1 }
}
