// Screen-edge arrow math for off-screen tracking targets (objective-tracking spec).

export interface EdgeArrow {
  /** Pixel position of the arrow, inset from the screen edge. */
  x: number
  y: number
  /** Radians, 0 = pointing right, clockwise (CSS rotate). */
  angle: number
}

/** Margins kept clear on each side of the screen, in pixels. */
export interface Insets { top: number; right: number; bottom: number; left: number }

/** Clear of the top bar and the backpack, which span the top and bottom edges. */
export const HUD_INSETS: Insets = { top: 84, right: 36, bottom: 96, left: 36 }

/**
 * Given a target's pixel position on a width x height screen (it may lie outside), return where to
 * draw an arrow clamped inside the inset rectangle, or null when the target is inside it already.
 */
export function edgeArrow(px: number, py: number, width: number, height: number, inset: number | Insets = 36): EdgeArrow | null {
  const m = typeof inset === 'number' ? { top: inset, right: inset, bottom: inset, left: inset } : inset
  const x0 = m.left
  const x1 = Math.max(x0 + 1, width - m.right)
  const y0 = m.top
  const y1 = Math.max(y0 + 1, height - m.bottom)
  if (px >= x0 && px <= x1 && py >= y0 && py <= y1) return null
  const cx = (x0 + x1) / 2
  const cy = (y0 + y1) / 2
  const dx = px - cx
  const dy = py - cy
  // Scale the direction from the rectangle's centre until it touches the rectangle.
  const k = Math.min(dx === 0 ? Infinity : (x1 - x0) / 2 / Math.abs(dx), dy === 0 ? Infinity : (y1 - y0) / 2 / Math.abs(dy))
  return { x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx) }
}
