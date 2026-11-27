// Creating finished buildings (from completed blueprints, decorations placed from the backpack, or tests).
import { BUILDINGS, rotatedSize } from './buildings'
import { emptySlots } from './inventory'
import type { BuildingEntity, BuildingType, GameState, Rotation } from './types'
import { addEntity, newId } from './world'

export function makeBuilding(s: GameState, type: BuildingType, x: number, z: number, rot: Rotation = 0, variant = 0): BuildingEntity {
  const [w, d] = rotatedSize(type, rot)
  const def = BUILDINGS[type]
  return addEntity<BuildingEntity>(s, {
    id: newId(s), kind: 'building', type, x, z, rot, w, d, variant,
    storage: emptySlots(def.storageSlots ?? 0),
    logsIn: 0, planksOut: 0, sawdust: 0, progress: 0, craft: null,
    residentId: null, keeperId: null, requests: [], requestRefill: 0,
  })
}
