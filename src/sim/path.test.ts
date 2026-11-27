import { describe, expect, it } from 'vitest'
import { makeBuilding } from './construct'
import { defaultSettings, newGame } from './newgame'
import { findPath, pathTime } from './path'
import { Floor, type GameState } from './types'
import { tileIndex } from './world'

/** A blank, fully walkable test map (everything owned, no entities). */
function blank(): GameState {
  const s = newGame({ ...defaultSettings('PATH'), size: 'small', everythingUnlocked: true })
  s.entities = {}
  s.map.occupant.fill('')
  s.map.terrain.fill(0)
  s.map.floor.fill(0)
  return s
}

const xz = (s: GameState, i: number) => [i % s.map.w, Math.floor(i / s.map.w)]

describe('pathfinding', () => {
  it('walks straight over grass when that is quickest', () => {
    const s = blank()
    const path = findPath(s, 10, 10, [tileIndex(s, 20, 10)])!
    expect(path).toHaveLength(10)
    expect(path.every((i) => xz(s, i)[1] === 10)).toBe(true)
  })

  it('takes a longer path route when it is faster overall', () => {
    const s = blank()
    // A path that detours one row up: 12 tiles long vs 10 straight, but 1.6x faster.
    for (let x = 10; x <= 20; x++) s.map.floor[tileIndex(s, x, 9)] = Floor.Path
    const path = findPath(s, 10, 10, [tileIndex(s, 20, 10)])!
    const onPath = path.filter((i) => s.map.floor[i] === Floor.Path).length
    expect(onPath).toBeGreaterThan(5)
  })

  it('cuts across grass when a path detour would be slower', () => {
    const s = blank()
    // Path far away (8 rows up): detour costs more than it saves.
    for (let x = 0; x < s.map.w; x++) s.map.floor[tileIndex(s, x, 2)] = Floor.Path
    const path = findPath(s, 10, 10, [tileIndex(s, 20, 10)])!
    expect(path.some((i) => s.map.floor[i] === Floor.Path)).toBe(false)
    expect(path).toHaveLength(10)
  })

  it('re-routes around a building placed on the route', () => {
    const s = blank()
    const before = findPath(s, 10, 10, [tileIndex(s, 20, 10)])!
    makeBuilding(s, 'cottage', 14, 9) // 3x3 block across row 10
    const after = findPath(s, 10, 10, [tileIndex(s, 20, 10)])!
    // Same number of steps is possible with diagonals, but the route must bend and take longer.
    expect(pathTime(s, 10, 10, after, 1, 1)).toBeGreaterThan(pathTime(s, 10, 10, before, 1, 1))
    expect(after.some((i) => s.map.occupant[i])).toBe(false)
  })

  it('does not cut corners past blocked tiles', () => {
    const s = blank()
    makeBuilding(s, 'crate', 11, 10)
    makeBuilding(s, 'crate', 10, 11)
    // Diagonal 10,10 -> 11,11 would squeeze between two crates.
    const path = findPath(s, 10, 10, [tileIndex(s, 11, 11)])
    expect(path === null || path.length > 1).toBe(true)
  })

  it('returns null when unreachable', () => {
    const s = blank()
    for (let x = 0; x < s.map.w; x++) s.map.terrain[tileIndex(s, x, 15)] = 2 // water wall
    expect(findPath(s, 10, 10, [tileIndex(s, 10, 30)])).toBeNull()
  })
})
