// Edge arrows computed inside the Canvas (render/ArrowProjector) and drawn outside it (ui/EdgeArrows).
import type { EdgeArrow } from './edgeArrow'

export interface ArrowView extends EdgeArrow {
  id: string
}

let arrows: ArrowView[] = []
let key = ''
const listeners = new Set<() => void>()

/** Replace the arrows; listeners fire only when something moved by at least a pixel or a degree. */
export function setArrows(next: ArrowView[]): void {
  const k = next.map((a) => `${a.id}:${Math.round(a.x)}:${Math.round(a.y)}:${Math.round((a.angle * 180) / Math.PI)}`).join('|')
  if (k === key) return
  key = k
  arrows = next
  for (const l of listeners) l()
}

export const getArrows = (): ArrowView[] => arrows

export function subscribeArrows(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
