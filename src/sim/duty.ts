// Who is working a workplace right now (workplaces spec: workplaces produce only when worked).
// Kept free of feature imports so production, economy and workers can all use it.
import { decorDef } from './decor'
import { hasAbility } from './tiers'
import { isWorkday, timeOfDay } from './time'
import { TUNING } from './tuning'
import type { BuildingEntity, GameState, ResidentEntity } from './types'
import { distanceToEntity, presentPlayers } from './world'

/** In the evening-hours window: from dusk until 2 in-game hours after (town-progression spec, Evening hours). */
export function isEvening(s: GameState): boolean {
  const t = timeOfDay(s)
  return t >= TUNING.duskAt && t < TUNING.duskAt + TUNING.eveningHours
}

/** A lamp, or a Lamplight decoration, stands within reach of this building's light. */
export function litByLamp(s: GameState, b: BuildingEntity): boolean {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building') continue
    const light = e.type === 'lamp' || (e.type === 'decor' && decorDef(e.decor)?.set === 'lamplight')
    if (light && distanceToEntity(b, e.x + e.w / 2, e.z + e.d / 2) <= TUNING.eveningLampRadius) return true
  }
  return false
}

/** Open for work: the workday, or with Evening hours, the evening at a workplace with a lamp beside it. */
export function isOpenFor(s: GameState, b: BuildingEntity | null): boolean {
  if (isWorkday(s)) return true
  return !!b && isEvening(s) && hasAbility(s, 'eveningHours') && litByLamp(s, b)
}

/** A staff member on duty at their workplace: it is open and they are within reach of it. */
export function onDutyAt(s: GameState, r: ResidentEntity, b: BuildingEntity): boolean {
  return r.workplaceId === b.id && !r.atHome && isOpenFor(s, b) && distanceToEntity(b, r.x, r.z) <= TUNING.interactReach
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
  return presentPlayers(s).some((p) => distanceToEntity(b, p.x, p.z) <= TUNING.interactReach)
}

/** Worked by a staff member on duty or by a player in reach. */
export function isWorked(s: GameState, b: BuildingEntity): boolean {
  return playerAt(s, b) || staffOnDuty(s, b).length > 0
}

/** Numeric part of an entity id ("e12" -> 12), for stable tie-breaks. */
export function idNum(id: string): number {
  return Number(id.slice(1)) || 0
}
