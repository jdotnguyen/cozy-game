// What the business card, Manage panel and jobs board say about a workplace (workplaces spec).
// Read-only over sim state.
import { BUILDINGS } from '../sim/buildings'
import { staffOnDuty } from '../sim/duty'
import { isRecipeWorkplace, recipeProblem } from '../sim/features/recipes'
import { hutTrees, roleOf } from '../sim/features/workplaces'
import { residentStatus, ROLE_NAMES } from '../sim/features/workers'
import { countItem, spaceFor } from '../sim/inventory'
import { isOpenFor } from '../sim/duty'
import type { BuildingEntity, GameState, ResidentEntity, WorkRole } from '../sim/types'

export interface StaffInfo {
  id: string
  name: string
  character: string
  pinned: boolean
  status: string
}

export interface WorkplaceInfo {
  id: string
  name: string
  role: WorkRole
  roleName: string
  staff: StaffInfo[]
  limit: number
  slots: number
  openVacancies: number
  today: number
  yesterday: number
  /** What today's figure counts. */
  figure: string
  /** Why it isn't working right now, if it isn't. */
  problem: string | null
}

const FIGURE: Record<WorkRole, string> = {
  forester: 'trees felled',
  sawyer: 'planks sawn',
  keeper: 'coins taken',
  courier: 'deliveries made',
  farmer: 'harvested',
  baker: 'baked',
  crafter: 'made',
}

function problemOf(s: GameState, b: BuildingEntity, role: WorkRole): string | null {
  if (isRecipeWorkplace(b)) {
    const why = recipeProblem(s, b)
    if (why) return why
    if (!isOpenFor(s, b) && b.staff.length) return 'Closed for the night'
    if (b.staff.length === 0 && b.staffLimit > 0) return 'Needs staff'
    return null
  }
  if (role === 'forester') {
    if (spaceFor(b.out, 'log') === 0) return 'Output full: build a crate'
    if (hutTrees(s, b) === 0) return 'No trees ready nearby'
  }
  if (role === 'sawyer' && b.logsIn > 0 && staffOnDuty(s, b).length === 0) {
    return b.staff.length ? 'Stay here to saw until the sawyer arrives' : 'Stay here to saw, or hire a sawyer'
  }
  if (role === 'keeper' && b.sells.every((item) => countItem(b.storage, item) === 0) && b.staff.length) return 'Waiting for stock'
  if (!isOpenFor(s, b) && b.staff.length) return 'Closed for the night'
  if (b.staff.length === 0 && b.staffLimit > 0) return 'Needs staff'
  return null
}

export function workplaceInfo(s: GameState, id: string): WorkplaceInfo | null {
  const b = s.entities[id]
  if (!b || b.kind !== 'building') return null
  const role = roleOf(b)
  if (!role) return null
  const staff = b.staff
    .map((sid) => s.entities[sid])
    .filter((r): r is ResidentEntity => r?.kind === 'resident')
    .map((r) => ({ id: r.id, name: r.name, character: r.character, pinned: r.pinned, status: residentStatus(r) }))
  return {
    id: b.id,
    name: BUILDINGS[b.type].name,
    role,
    roleName: ROLE_NAMES[role],
    staff,
    limit: b.staffLimit,
    slots: BUILDINGS[b.type].workplace?.slots ?? 0,
    openVacancies: s.vacancies.filter((v) => v.workplaceId === b.id).length,
    today: b.today,
    yesterday: b.yesterday,
    figure: FIGURE[role],
    problem: problemOf(s, b, role),
  }
}

/** Jobless residents, for "Assign…". */
export function joblessResidents(s: GameState): { id: string; name: string; character: string }[] {
  return Object.values(s.entities)
    .filter((e): e is ResidentEntity => e.kind === 'resident' && !e.workplaceId)
    .map((r) => ({ id: r.id, name: r.name, character: r.character }))
}
