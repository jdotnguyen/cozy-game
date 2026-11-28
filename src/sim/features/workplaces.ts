// Workplaces: staff, demand, vacancies, hiring, morning rebalancing and manual staffing
// (workplaces spec; design.md, Decisions 3-5). Runs once a second, before deliveries.
import { BUILDINGS } from '../buildings'
import { on } from '../commands'
import { idNum } from '../duty'
import { stat } from '../hooks'
import { addItem, countItem, spaceFor } from '../inventory'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { crossedTime } from '../time'
import { TICK_HZ, TUNING, VISITOR_MENU } from '../tuning'
import type { BuildingEntity, EntityId, GameState, ItemKind, ResidentEntity, WorkRole } from '../types'
import { tileIndex } from '../world'
import { doableCount, releaseClaim, townSupply } from './deliveries'
import { onInteractBuilding, startActing } from './interact'
import { canPlantAt } from './trees'
import { recipeInputs, recipeOf } from './recipes'
import { effectiveSells } from './stock'

export function roleOf(b: BuildingEntity): WorkRole | null {
  return BUILDINGS[b.type].workplace?.role ?? null
}

export function slotsOf(b: BuildingEntity): number {
  return BUILDINGS[b.type].workplace?.slots ?? 0
}

/** Workplaces in entity (creation) order. */
export function workplaces(s: GameState): BuildingEntity[] {
  return Object.values(s.entities).filter((e): e is BuildingEntity => e.kind === 'building' && !!BUILDINGS[e.type].workplace)
}

export function residentOf(s: GameState, id: EntityId): ResidentEntity | null {
  const e = s.entities[id]
  return e && e.kind === 'resident' ? e : null
}

function workplaceOf(s: GameState, id: EntityId): BuildingEntity | null {
  const e = s.entities[id]
  return e && e.kind === 'building' && roleOf(e) ? e : null
}

// ---------------------------------------------------------------------------------------------
// Demand

/** Tiles within a forester's hut's radius, measured from its centre. */
export function inHutRadius(hut: BuildingEntity, x: number, z: number): boolean {
  return Math.hypot(x + 0.5 - (hut.x + hut.w / 2), z + 0.5 - (hut.z + hut.d / 2)) <= TUNING.foresterRadius
}

export function hutTrees(s: GameState, hut: BuildingEntity): number {
  let n = 0
  for (const e of Object.values(s.entities)) if (e.kind === 'tree' && e.stage === 'tree' && inHutRadius(hut, e.x, e.z)) n++
  return n
}

/** Nearest free grass in a hut's radius to (px, pz), as a tile index, or -1. */
export function hutPlantSpot(s: GameState, hut: BuildingEntity, px: number, pz: number): number {
  const r = TUNING.foresterRadius
  const cx = Math.floor(hut.x + hut.w / 2)
  const cz = Math.floor(hut.z + hut.d / 2)
  let best = -1
  let bd = Infinity
  for (let z = cz - r - 1; z <= cz + r; z++) for (let x = cx - r - 1; x <= cx + r; x++) {
    if (!inHutRadius(hut, x, z) || !canPlantAt(s, x, z)) continue
    const d = Math.hypot(x + 0.5 - px, z + 0.5 - pz)
    if (d < bd) { bd = d; best = tileIndex(s, x, z) }
  }
  return best
}


/** Raw workload: what is waiting for this workplace to do (design.md, Decision 3). */
export function rawWorkload(s: GameState, b: BuildingEntity, courierWork: number): number {
  switch (roleOf(b)) {
    case 'forester': {
      const trees = spaceFor(b.out, 'log') > 0 ? Math.min(TUNING.foresterMaxTrees, hutTrees(s, b)) : 0
      const plant = countItem(b.out, 'sapling') > 0 && hutPlantSpot(s, b, b.x, b.z) >= 0 ? 1 : 0
      return trees + plant
    }
    case 'sawyer': return Math.min(TUNING.workloadCap, b.logsIn + townSupply(s, 'log', b.id))
    case 'keeper': {
      let n = 0
      let menu = false
      for (const item of effectiveSells(b)) {
        const held = countItem(b.storage, item) + townSupply(s, item)
        n += held
        if (held > 0 && VISITOR_MENU.includes(item)) menu = true
      }
      // Visitors buy one at a time, so any visitor-menu goods to sell keep a keeper on (visitors spec).
      return Math.min(TUNING.workloadCap, menu ? Math.max(n, TUNING.perWorker.keeper) : n)
    }
    case 'courier': return courierWork
    // A field or orchard always wants its farmer while it has room for the harvest.
    case 'farmer': return recipeOf(b) && spaceFor(b.out, Object.keys(recipeOf(b)?.outputs ?? {})[0] as ItemKind) > 0 ? TUNING.perWorker.farmer : 0
    case 'baker':
    case 'crafter': {
      let n = 0
      for (const item of recipeInputs(b)) n += countItem(b.storage, item) + townSupply(s, item, b.id)
      return Math.min(TUNING.workloadCap, n)
    }
    default: return 0
  }
}

/** Staff the smoothed workload calls for, within the staff limit. At least half a worker's work hires one. */
export function desiredStaff(b: BuildingEntity): number {
  const role = roleOf(b)
  if (!role) return 0
  return Math.min(b.staffLimit, Math.max(0, Math.round(b.workload / TUNING.perWorker[role])))
}

/** Desired staff per workplace; couriers are shared out across posts in creation order. */
function desiredAll(s: GameState): Map<EntityId, number> {
  const out = new Map<EntityId, number>()
  const posts = workplaces(s).filter((b) => roleOf(b) === 'courier')
  let couriers = posts.length ? Math.round((posts[0] as BuildingEntity).workload / TUNING.perWorker.courier) : 0
  for (const b of workplaces(s)) {
    if (roleOf(b) === 'courier') {
      const n = Math.min(b.staffLimit, couriers)
      couriers -= n
      out.set(b.id, n)
    } else out.set(b.id, desiredStaff(b))
  }
  return out
}

// ---------------------------------------------------------------------------------------------
// Hiring and releasing

export function hire(s: GameState, r: ResidentEntity, b: BuildingEntity, pinned: boolean, ctx: SimContext): void {
  if (r.workplaceId) release(s, r, ctx)
  r.workplaceId = b.id
  r.pinned = pinned
  r.hiredAt = s.tick
  delete r.quitFrom
  b.staff.push(r.id)
  if (r.task.t !== 'home') r.task = { t: 'idle', reason: '', wait: 1 }
  stat(s, 'hires')
  ctx.emit({ type: 'hired', residentId: r.id, workplaceId: b.id })
}

/** Make a worker jobless. Goods they carry are stored, never lost (deliveries spec). */
export function release(s: GameState, r: ResidentEntity, _ctx?: SimContext): void {
  const b = r.workplaceId ? workplaceOf(s, r.workplaceId) : null
  if (b) b.staff = b.staff.filter((id) => id !== r.id)
  releaseClaim(s, r)
  r.workplaceId = null
  r.pinned = false
  r.joblessSince = s.tick
  if (r.task.t !== 'home') r.task = { t: 'idle', reason: '', wait: 1 }
}

function countOpen(s: GameState, b: BuildingEntity): number {
  let n = 0
  for (const v of s.vacancies) if (v.workplaceId === b.id) n++
  return n
}

function jobless(s: GameState): ResidentEntity[] {
  return Object.values(s.entities)
    .filter((e): e is ResidentEntity => e.kind === 'resident' && !e.workplaceId)
    .sort((a, b) => a.joblessSince - b.joblessSince || idNum(a.id) - idNum(b.id))
}

/** Jobless residents take the oldest open vacancies (no priorities, no distance). */
export function fillVacancies(s: GameState, ctx: SimContext): void {
  const pool = jobless(s)
  for (const v of [...s.vacancies]) {
    if (!pool.length) break
    const k = pool.findIndex((r) => r.quitFrom !== v.workplaceId)
    if (k < 0) continue
    const r = pool.splice(k, 1)[0] as ResidentEntity
    const b = workplaceOf(s, v.workplaceId)
    s.vacancies = s.vacancies.filter((x) => x.id !== v.id)
    if (!b) continue
    hire(s, r, b, false, ctx)
  }
}

/** Post or withdraw vacancies so staff plus open vacancies matches desired staff. */
function reconcile(s: GameState, desired: Map<EntityId, number>): void {
  s.vacancies = s.vacancies.filter((v) => !!workplaceOf(s, v.workplaceId))
  for (const b of workplaces(s)) {
    let want = (desired.get(b.id) ?? 0) - b.staff.length - countOpen(s, b)
    while (want > 0) {
      s.vacancies.push({ id: `v${s.nextJobId++}`, workplaceId: b.id, posted: s.tick })
      want--
    }
    for (let i = s.vacancies.length - 1; i >= 0 && want < 0; i--) {
      if (s.vacancies[i]?.workplaceId !== b.id) continue
      s.vacancies.splice(i, 1)
      want++
    }
  }
}

/** Release workers above `keep`, unpinned first, newest first (then pinned, newest first). */
function trimStaff(s: GameState, b: BuildingEntity, keep: number, allowPinned: boolean, ctx: SimContext): void {
  const staff = b.staff.map((id) => residentOf(s, id)).filter((r): r is ResidentEntity => !!r)
  const order = [...staff].sort((x, y) => Number(x.pinned) - Number(y.pinned) || y.hiredAt - x.hiredAt || idNum(y.id) - idNum(x.id))
  let extra = b.staff.length - keep
  for (const r of order) {
    if (extra <= 0) break
    if (r.pinned && !allowPinned) continue
    release(s, r, ctx)
    extra--
  }
}

/** Morning rebalancing: placed workers leave workplaces that no longer need them, then rehire. */
export function rebalance(s: GameState, ctx: SimContext): void {
  const desired = desiredAll(s)
  for (const b of workplaces(s)) trimStaff(s, b, desired.get(b.id) ?? 0, false, ctx)
  reconcile(s, desired)
  fillVacancies(s, ctx)
}

system(20, (s, ctx) => {
  // Day rollover for today's figures.
  if (crossedTime(s, 0)) for (const b of workplaces(s)) { b.yesterday = b.today; b.today = 0 }
  if (crossedTime(s, TUNING.dawnAt)) {
    for (const e of Object.values(s.entities)) if (e.kind === 'resident') delete e.quitFrom
    if (s.settings.rules.morningRebalance) rebalance(s, ctx)
  }
  if (s.tick % TICK_HZ !== 0) return
  const courierWork = doableCount(s)
  for (const b of workplaces(s)) {
    b.workload += (rawWorkload(s, b, courierWork) - b.workload) / TUNING.demandWindowSecs
  }
  reconcile(s, desiredAll(s))
  fillVacancies(s, ctx)
})

// ---------------------------------------------------------------------------------------------
// Commands (workplaces spec, Manual staffing)

on('assignWorker', (s, cmd, ctx) => {
  const r = residentOf(s, cmd.residentId)
  if (!r) return 'No such townsperson'
  const b = workplaceOf(s, cmd.workplaceId)
  if (!b) return 'That is not a workplace'
  if (r.workplaceId === b.id) {
    r.pinned = true
    return
  }
  if (b.staff.length >= b.staffLimit) return `The ${BUILDINGS[b.type].name.toLowerCase()} is full`
  hire(s, r, b, true, ctx)
})

on('removeWorker', (s, cmd, ctx) => {
  const r = residentOf(s, cmd.residentId)
  if (!r) return 'No such townsperson'
  if (!r.workplaceId) return `${r.name} has no job`
  const from = r.workplaceId
  release(s, r, ctx)
  r.quitFrom = from
  fillVacancies(s, ctx)
})

on('setPinned', (s, cmd) => {
  const r = residentOf(s, cmd.residentId)
  if (!r) return 'No such townsperson'
  if (!r.workplaceId) return `${r.name} has no job`
  r.pinned = !!cmd.pinned
})

on('setStaffLimit', (s, cmd, ctx) => {
  const b = workplaceOf(s, cmd.workplaceId)
  if (!b) return 'That is not a workplace'
  if (!Number.isInteger(cmd.limit) || cmd.limit < 0 || cmd.limit > slotsOf(b)) return `The limit must be between 0 and ${slotsOf(b)}`
  b.staffLimit = cmd.limit
  trimStaff(s, b, b.staffLimit, true, ctx)
  reconcile(s, desiredAll(s))
  fillVacancies(s, ctx)
})

// ---------------------------------------------------------------------------------------------
// E at a forester's hut: saplings in; otherwise take its logs and saplings (inventory spec).
// E at a courier post opens its Manage panel.

onInteractBuilding('foresterHut', (_s, p, b, ctx) => {
  const saplings = Math.min(countItem(p.backpack, 'sapling'), spaceFor(b.out, 'sapling'))
  if (saplings > 0) {
    for (let k = 0; k < saplings; k++) {
      const i = p.backpack.findIndex((sl) => sl?.item === 'sapling')
      const sl = p.backpack[i]
      if (!sl) break
      sl.qty--
      if (sl.qty <= 0) p.backpack[i] = null
    }
    addItem(b.out, 'sapling', saplings)
    startActing(p, 5)
    ctx.emit({ type: 'deliver', x: b.x + b.w / 2, z: b.z + b.d / 2 })
    return
  }
  let took = 0
  for (const sl of b.out) {
    if (!sl) continue
    const n = addItem(p.backpack, sl.item, sl.qty)
    sl.qty -= n
    took += n
    if (n > 0) p.carried = sl.item
  }
  b.out = b.out.map((sl) => (sl && sl.qty > 0 ? sl : null))
  if (took > 0) {
    startActing(p, 5)
    ctx.emit({ type: 'pickup', playerId: p.id, item: p.carried ?? 'log', qty: took })
    return
  }
  ctx.emit({ type: 'openPanel', playerId: p.id, targetId: b.id })
})

onInteractBuilding('courierPost', (_s, p, b, ctx) => {
  ctx.emit({ type: 'openPanel', playerId: p.id, targetId: b.id })
})
