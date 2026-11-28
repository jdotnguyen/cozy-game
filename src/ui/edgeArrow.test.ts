import { describe, expect, it } from 'vitest'
import { edgeArrow } from './edgeArrow'

describe('edgeArrow', () => {
  it('is hidden when the target is on screen', () => {
    expect(edgeArrow(400, 300, 800, 600)).toBeNull()
  })
  it('clamps an off-screen target to the inset edge and points at it', () => {
    const a = edgeArrow(2000, 300, 800, 600, 40)!
    expect(a.x).toBeCloseTo(760)
    expect(a.y).toBeCloseTo(300)
    expect(a.angle).toBeCloseTo(0)
  })
  it('handles corners and up/down', () => {
    const c = edgeArrow(-500, -500, 800, 600, 40)!
    expect(c.x).toBeGreaterThanOrEqual(40)
    expect(c.y).toBeGreaterThanOrEqual(40)
    expect(Math.min(c.x - 40, c.y - 40)).toBeCloseTo(0)
    const up = edgeArrow(400, -900, 800, 600, 40)!
    expect(up.y).toBeCloseTo(40)
    expect(up.angle).toBeCloseTo(-Math.PI / 2)
  })
})

describe('edgeArrow with per-side insets', () => {
  const m = { top: 80, right: 30, bottom: 100, left: 30 }
  it('keeps an arrow for a target above the screen below the top inset', () => {
    const a = edgeArrow(400, -500, 800, 600, m)!
    expect(a.y).toBeCloseTo(80)
    expect(a.angle).toBeLessThan(0)
  })
  it('keeps an arrow for a target below the screen above the bottom inset', () => {
    const a = edgeArrow(400, 5000, 800, 600, m)!
    expect(a.y).toBeCloseTo(500)
  })
  it('hides the arrow for a target inside the inset rectangle', () => {
    expect(edgeArrow(400, 300, 800, 600, m)).toBeNull()
  })
})
