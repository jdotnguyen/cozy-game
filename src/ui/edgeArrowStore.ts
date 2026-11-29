// Edge arrows computed inside the Canvas (render/ArrowProjector) and drawn outside it (ui/EdgeArrows).
// Each projector publishes under its own source key, so the tracked goal and the other players coexist.
import type { PlayerColour } from '../game/session'
import type { EdgeArrow } from './edgeArrow'

export interface ArrowView extends EdgeArrow {
  id: string
  /** A player's roster colour; without one the arrow is the reward-coloured goal arrow. */
  colour?: PlayerColour
  /** A short label drawn on the arrow instead of the pointer glyph (a player's initial). */
  label?: string
}

const sources = new Map<string, { list: ArrowView[]; key: string }>()
let merged: ArrowView[] = []
const listeners = new Set<() => void>()

const keyOf = (list: ArrowView[]) =>
  list.map((a) => `${a.id}:${a.colour ?? ''}:${a.label ?? ''}:${Math.round(a.x)}:${Math.round(a.y)}:${Math.round((a.angle * 180) / Math.PI)}`).join('|')

/** Replace one source's arrows; listeners fire only when something moved by at least a pixel or a degree. */
export function setArrows(source: string, next: ArrowView[]): void {
  const key = keyOf(next)
  if ((sources.get(source)?.key ?? '') === key) return
  if (next.length) sources.set(source, { list: next, key })
  else sources.delete(source)
  merged = [...sources.values()].flatMap((s) => s.list)
  for (const l of listeners) l()
}

export const getArrows = (): ArrowView[] => merged

export function subscribeArrows(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
