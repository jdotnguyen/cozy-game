// Where visitors arrive and leave (visitors spec): the road's entry on the map edge, the shuttle stop
// and the train station. A town with no road receives them on the Town Square.
import { BUILDINGS } from './buildings'
import { approachTiles } from './path'
import { squareTile } from './square'
import type { BuildingEntity, GameState } from './types'
import { isWalkable } from './world'

export interface Gateway {
  /** 'road', or the gateway building's id. */
  key: string
  /** The tile visitors appear on and walk back to. */
  tile: number
  kind: 'road' | 'shuttleStop' | 'trainStation'
}

/** A walkable tile beside a gateway building, or null if it is walled in. */
function besideBuilding(s: GameState, b: BuildingEntity): number | null {
  for (const i of approachTiles(s, b.x, b.z, b.w, b.d)) if (isWalkable(s, i % s.map.w, Math.floor(i / s.map.w))) return i
  return null
}

/** The town's gateways right now, road first. */
export function gateways(s: GameState): Gateway[] {
  const out: Gateway[] = []
  const road = s.town.roadEntry ?? squareTile(s, 0)
  if (road !== null) out.push({ key: 'road', tile: road, kind: 'road' })
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || !BUILDINGS[e.type].gateway) continue
    const tile = besideBuilding(s, e)
    if (tile !== null) out.push({ key: e.id, tile, kind: e.type as Gateway['kind'] })
  }
  return out
}

/** Where a visitor who came through `key` leaves: that gateway, else the road. */
export function exitTile(s: GameState, key: string): number | null {
  const all = gateways(s)
  return (all.find((g) => g.key === key) ?? all.find((g) => g.key === 'road'))?.tile ?? null
}
