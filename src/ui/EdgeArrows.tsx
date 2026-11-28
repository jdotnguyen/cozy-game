// Off-screen target arrows (objective-tracking spec): an overlay drawn over the canvas. The in-Canvas
// half (render/ArrowProjector) projects the targets; this only draws what it is given. Never takes pointer events.
import { useSyncExternalStore, type CSSProperties } from 'react'
import { getArrows, subscribeArrows } from './edgeArrowStore'
import './build.css'

export function EdgeArrows() {
  const arrows = useSyncExternalStore(subscribeArrows, getArrows)
  if (!arrows.length) return null
  return (
    <div className="edge-arrows" aria-hidden="true">
      {arrows.map((a) => (
        <div key={a.id} className="edge-arrow" style={{ '--x': `${a.x}px`, '--y': `${a.y}px`, '--angle': `${a.angle}rad` } as CSSProperties}>
          <span>➤</span>
        </div>
      ))}
    </div>
  )
}
