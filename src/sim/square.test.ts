import { describe, expect, it } from 'vitest'
import { makeBuilding } from './construct'
import { defaultSettings, newGame } from './newgame'
import { layGeneratedRoad, layUpgradeRoad, placeSquareNear } from './square'
import { Floor, Terrain, type GameState } from './types'
import { inBounds, isOwned, tileIndex } from './world'

/** An empty small map: all grass, nothing on it, no square or road yet. */
function blank(): GameState {
  const s = newGame({ ...defaultSettings('SQUARE'), size: 'small' })
  s.entities = {}
  s.map.occupant.fill('')
  s.map.terrain.fill(Terrain.Grass)
  s.map.floor.fill(Floor.None)
  s.town = { squareId: null, roadEntry: null }
  return s
}

const roadTiles = (s: GameState) => s.map.floor.flatMap((f, i) => (f === Floor.Road ? [i] : []))
const xz = (s: GameState, i: number) => [i % s.map.w, Math.floor(i / s.map.w)] as const

describe('generated road', () => {
  it('takes the shortest straight line to an edge', () => {
    const s = blank()
    const sq = makeBuilding(s, 'townSquare', 30, 10)
    s.town.squareId = sq.id
    layGeneratedRoad(s, sq)
    // North is 10 tiles away, the closest edge: a straight column up to z = 0.
    const [ex, ez] = xz(s, s.town.roadEntry!)
    expect([ex, ez]).toEqual([31, 0])
    expect(roadTiles(s)).toHaveLength(10)
  })

  it('follows the shortest land route when every straight line crosses water (river in the way)', () => {
    const s = blank()
    const sq = makeBuilding(s, 'townSquare', 30, 30)
    s.town.squareId = sq.id
    // Water across each straight line, with one gap north of the square, off its straight line.
    for (let x = 0; x < s.map.w; x++) if (x !== 25) s.map.terrain[tileIndex(s, x, 20)] = Terrain.Water
    for (let z = 20; z < s.map.h; z++) {
      s.map.terrain[tileIndex(s, 40, z)] = Terrain.Water
      s.map.terrain[tileIndex(s, 20, z)] = Terrain.Water
    }
    for (let x = 20; x <= 40; x++) s.map.terrain[tileIndex(s, x, 45)] = Terrain.Water
    layGeneratedRoad(s, sq)
    expect(s.town.roadEntry).not.toBeNull()
    for (const t of roadTiles(s)) expect(s.map.terrain[t]).not.toBe(Terrain.Water)
    expect(roadTiles(s)).toContain(tileIndex(s, 25, 20)) // through the gap
  })

  it('removes trees and rocks on the road', () => {
    const s = newGame(defaultSettings('ROAD-TREES'))
    for (const t of roadTiles(s)) expect(s.map.occupant[t]).toBe('')
  })
})

describe('upgrade road', () => {
  it('uses only free, floorless tiles and leaves everything else alone', () => {
    const s = blank()
    s.land.owned.fill(true)
    const crate = makeBuilding(s, 'crate', 31, 8)
    s.map.floor[tileIndex(s, 31, 7)] = Floor.Path
    const sq = placeSquareNear(s, (x, z) => isOwned(s, x, z))!
    expect(sq).not.toBeNull()
    const before = { crate: s.map.occupant[tileIndex(s, 31, 8)], path: s.map.floor[tileIndex(s, 31, 7)] }
    layUpgradeRoad(s, sq)
    expect(s.town.roadEntry).not.toBeNull()
    expect(s.map.occupant[tileIndex(s, 31, 8)]).toBe(before.crate)
    expect(s.map.floor[tileIndex(s, 31, 7)]).toBe(before.path)
    for (const t of roadTiles(s)) expect(s.map.occupant[t]).toBe('')
    expect(crate.id).toBe(before.crate)
  })

  it('places the square on owned, free, floorless land as near the start point as possible', () => {
    const s = blank()
    s.land.owned.fill(false)
    // Own only the top-left area.
    s.land.owned[0] = true
    const sq = placeSquareNear(s, (x, z) => isOwned(s, x, z))!
    for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) expect(isOwned(s, sq.x + dx, sq.z + dz)).toBe(true)
  })

  it('lays no road when the square is walled in', () => {
    const s = blank()
    s.land.owned.fill(true)
    const sq = placeSquareNear(s, () => true)!
    for (let z = sq.z - 2; z <= sq.z + 4; z++) for (let x = sq.x - 2; x <= sq.x + 4; x++) {
      const ring = x === sq.x - 2 || x === sq.x + 4 || z === sq.z - 2 || z === sq.z + 4
      if (ring && inBounds(s, x, z)) s.map.terrain[tileIndex(s, x, z)] = Terrain.Water
    }
    layUpgradeRoad(s, sq)
    expect(s.town.roadEntry).toBeNull()
    expect(roadTiles(s)).toHaveLength(0)
  })
})
