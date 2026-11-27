import { describe, expect, it } from 'vitest'
import { Floor, Terrain } from '../types'
import { makeSim, P, player, run } from '../testing'
import { tileIndex } from '../world'
import { screenToWorld } from './movement'

describe('player movement', () => {
  it('maps W to world (-1, 0, -1) normalised and D to (1, 0, -1)', () => {
    const [wx, wz] = screenToWorld(0, 1)
    expect(wx).toBeCloseTo(-Math.SQRT1_2)
    expect(wz).toBeCloseTo(-Math.SQRT1_2)
    const [dx, dz] = screenToWorld(1, 0)
    expect(dx).toBeCloseTo(Math.SQRT1_2)
    expect(dz).toBeCloseTo(-Math.SQRT1_2)
    const [ax, az] = screenToWorld(1, 1) // diagonal is normalised, not faster
    expect(Math.hypot(ax, az)).toBeCloseTo(1)
  })

  it('holding W moves the player up the screen', () => {
    const sim = makeSim()
    const p = player(sim.getState())
    const [x0, z0] = [p.x, p.z]
    sim.submit({ type: 'setMoveInput', playerId: P, x: 0, y: 1 })
    run(sim, 10)
    expect(p.x).toBeLessThan(x0)
    expect(p.z).toBeLessThan(z0)
    expect(p.x - x0).toBeCloseTo(p.z - z0, 5)
    expect(p.moving).toBe(true)
  })

  it('stops at the shore', () => {
    const sim = makeSim()
    const s = sim.getState()
    const p = player(s)
    // Turn the row of tiles two steps "up-screen" into water.
    const tx = Math.floor(p.x) - 3
    for (let z = 0; z < s.map.h; z++) for (let x = 0; x <= tx; x++) s.map.terrain[tileIndex(s, x, z)] = Terrain.Water
    sim.submit({ type: 'setMoveInput', playerId: P, x: -1, y: 1 }) // screen up-left = world -x
    run(sim, 200)
    expect(p.x).toBeGreaterThanOrEqual(tx + 1)
    expect(p.x).toBeLessThan(tx + 1.5)
  })

  it('moves faster on a path tile', () => {
    function distance(withPath: boolean) {
      const sim = makeSim()
      const s = sim.getState()
      const p = player(s)
      if (withPath) for (let z = 0; z < s.map.h; z++) for (let x = 0; x < s.map.w; x++) s.map.floor[tileIndex(s, x, z)] = Floor.Path
      const x0 = p.x
      sim.submit({ type: 'setMoveInput', playerId: P, x: 1, y: -1 }) // world +x
      run(sim, 6)
      return p.x - x0
    }
    expect(distance(true)).toBeGreaterThan(distance(false) * 1.4)
  })
})
