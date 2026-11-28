// Creating finished buildings (from completed blueprints, decorations placed from the backpack, or tests).
import { BUILDINGS, rotatedSize } from './buildings'
import { emptySlots } from './inventory'
import { TUNING, VISITOR_MENU } from './tuning'
import type { BuildingEntity, BuildingType, DecorId, GameState, Rotation } from './types'
import { addEntity, newId } from './world'

/** A building entity object, not yet on the map. */
export function buildingEntity(id: string, type: BuildingType, x: number, z: number, rot: Rotation = 0, variant = 0, decor?: DecorId): BuildingEntity {
  const [w, d] = rotatedSize(type, rot, decor)
  const def = BUILDINGS[type]
  return {
    id, kind: 'building', type, x, z, rot, w, d, variant,
    storage: emptySlots(def.storageSlots ?? (def.recipes ? TUNING.recipeInSlots : 0)),
    logsIn: 0, planksOut: 0, sawdust: 0, progress: 0, craft: null,
    homeOf: [], staff: [], staffLimit: def.workplace?.slots ?? 0, workload: 0,
    out: emptySlots(type === 'foresterHut' ? TUNING.hutOutSlots : def.recipes ? TUNING.recipeOutSlots : 0),
    sells: type === 'marketStall' ? ['plank', ...VISITOR_MENU] : [],
    recipe: def.recipes?.[0] ?? null,
    autoSells: [],
    today: 0, yesterday: 0,
    requests: [], requestRefill: 0,
    ...(decor ? { decor } : {}),
  }
}

export function makeBuilding(s: GameState, type: BuildingType, x: number, z: number, rot: Rotation = 0, variant = 0, decor?: DecorId): BuildingEntity {
  return addEntity(s, buildingEntity(newId(s), type, x, z, rot, variant, decor))
}
