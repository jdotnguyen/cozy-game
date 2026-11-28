// Who is working a workplace right now (workplaces spec: workplaces produce only when worked).
// Kept free of feature imports so production, economy and workers can all use it.
import { isWorkday } from './time'
import { TUNING } from './tuning'
import type { BuildingEntity, GameState, ResidentEntity } from './types'
import { distanceToEntity } from './world'

/** A staff member on duty at their workplace: it is the workday and they are within reach of it. */
export function onDutyAt(s: GameState, r: ResidentEntity, b: BuildingEntity): boolean {
  return r.workplaceId === b.id && !r.atHome && isWorkday(s) && distanceToEntity(b, r.x, r.z) <= TUNING.interactReach
}

/** Staff on duty at a workplace, in hiring order. */
export function staffOnDuty(s: GameState, b: BuildingEntity): ResidentEntity[] {
  const out: ResidentEntity[] = []
  for (const id of b.staff) {
    const r = s.entities[id]
    if (r && r.kind === 'resident' && onDutyAt(s, r, b)) out.push(r)
  }
  return out
}

/** A player within reach is working it by hand. */
export function playerAt(s: GameState, b: BuildingEntity): boolean {
  return Object.values(s.players).some((p) => distanceToEntity(b, p.x, p.z) <= TUNING.interactReach)
}

/** Worked by a staff member on duty or by a player in reach. */
export function isWorked(s: GameState, b: BuildingEntity): boolean {
  return playerAt(s, b) || staffOnDuty(s, b).length > 0
}

/** Numeric part of an entity id ("e12" -> 12), for stable tie-breaks. */
export function idNum(id: string): number {
  return Number(id.slice(1)) || 0
}
