// Townsfolk: arrive along the road, keep a daily routine, and work at their workplace on their own
// (workers spec; design.md, Decisions 6-7). Walking, reach and pathfinding are as in the slice.
import { BUILDINGS } from '../buildings'
import { idNum, isOpenFor } from '../duty'
import { stat } from '../hooks'
import { countItem } from '../inventory'
import { approachTiles, findPath } from '../path'
import { pick } from '../rng'
import type { SimContext } from '../sim'
import { squareTile, townSquare } from '../square'
import { system } from '../systems'
import { crossedTime, isWorkday, timeOfDay } from '../time'
import { ITEMS, TICK_HZ, TUNING } from '../tuning'
import type {
  BuildingEntity, Entity, EntityId, GameState, PileEntity, Quirk, ResidentEntity, TreeEntity, WorkerAction, WorkerTask, WorkRole,
} from '../types'
import { distanceToEntity, entityCenter, tileIndex, tileSpeed } from '../world'
import { claimNext, completeDelivery, findDelivery, releaseClaim, releaseUnreachable } from './deliveries'
import { onInteract } from './interact'
import { giveTo, roomAt, storages, takeFrom } from './stock'
import { canPlantAt, chopTree, plantSapling } from './trees'
import { hutPlantSpot, inHutRadius, roleOf } from './workplaces'

export const RESIDENT_NAMES = ['Maple', 'Juniper', 'Otis', 'Pip', 'Hazel', 'Bram', 'Wren', 'Clem', 'Dot', 'Fig', 'Rosie', 'Moss', 'Tansy', 'Bo', 'Lark', 'Sage']
export const TOWNSFOLK_MODELS = ['characterFemaleD', 'characterMaleD', 'characterFemaleE', 'characterMaleE', 'characterFemaleF', 'characterMaleF', 'characterMaleG', 'characterKnight', 'characterAlien']
export const QUIRKS: Quirk[] = ['hummer', 'waver', 'napper', 'headCarrier']
export const ROLE_NAMES: Record<WorkRole, string> = { forester: 'Forester', sawyer: 'Sawyer', keeper: 'Stall keeper', courier: 'Courier', farmer: 'Farmer', baker: 'Baker', crafter: 'Crafter' }
export const QUIRK_TEXT: Record<Quirk, string> = {
  hummer: 'Hums while working',
  waver: 'Waves when you pass by',
  napper: 'Naps under a tree after lunch',
  headCarrier: 'Carries things on their head',
}

const NAP_AT = 0.55 // time of day: just after lunch (13:12)
const RETRY = 40 // ticks between idle retries
const SAPLINGS_PER_TRIP = 5

const idle = (reason: string, wait = RETRY): WorkerTask => ({ t: 'idle', reason, wait })

export function residents(s: GameState): ResidentEntity[] {
  return Object.values(s.entities).filter((e): e is ResidentEntity => e.kind === 'resident')
}

export function dayFraction(s: GameState): number {
  return (s.tick % TUNING.dayTicks) / TUNING.dayTicks
}

function building(s: GameState, id: EntityId | null): BuildingEntity | null {
  const e = id ? s.entities[id] : undefined
  return e && e.kind === 'building' ? e : null
}

// ---------------------------------------------------------------------------------------------
// Arrival (town-square spec: residents arrive by road)

function tileXZ(s: GameState, i: number): [number, number] {
  return [i % s.map.w, Math.floor(i / s.map.w)]
}

/** Where a new resident starts: the road's entry, else the square, else their door. */
function arrivalPoint(s: GameState, n: number, goals: number[]): { x: number; z: number; path: number[] } {
  if (s.town.roadEntry !== null) {
    const [x, z] = tileXZ(s, s.town.roadEntry)
    const path = findPath(s, x, z, goals)
    if (path) return { x, z, path }
  }
  const sq = squareTile(s, n)
  if (sq !== null) {
    const [x, z] = tileXZ(s, sq)
    const path = findPath(s, x, z, goals)
    if (path) return { x, z, path }
  }
  const [x, z] = goals.length ? tileXZ(s, goals[0] as number) : [s.map.spawnX, s.map.spawnZ]
  return { x, z, path: [] }
}

/** `at: 'home'`: already living there, standing at the door (starter town), with no walk in. */
export function spawnResident(s: GameState, home: BuildingEntity, ctx: SimContext, opts: { at?: 'road' | 'home' } = {}): ResidentEntity {
  const n = s.residentsArrived++
  const name = RESIDENT_NAMES[n % RESIDENT_NAMES.length] as string
  const goals = approachTiles(s, home.x, home.z, home.w, home.d)
  const door = goals.length ? tileXZ(s, goals[0] as number) : [s.map.spawnX, s.map.spawnZ]
  const start = opts.at === 'home' ? { x: door[0] as number, z: door[1] as number, path: [] as number[] } : arrivalPoint(s, n, goals)
  // Townsfolk never wear the same look as a mayor.
  const mayorLooks = new Set(Object.values(s.players).map((p) => p.character))
  const looks = TOWNSFOLK_MODELS.filter((m) => !mayorLooks.has(m))
  const r: ResidentEntity = {
    id: `e${s.nextId++}`, kind: 'resident', name,
    character: looks[n % looks.length] as string,
    quirk: pick(s.rng, QUIRKS),
    homeId: home.id, x: start.x + 0.5, z: start.z + 0.5, facing: 0,
    workplaceId: null, pinned: false, hiredAt: 0, joblessSince: s.tick, deliveryId: null, atHome: false,
    carrying: null,
    task: { t: 'walk', path: start.path, step: 0, goals, nav: s.navVersion, then: idle('', 1) },
    actionsToday: 0, nappedToday: false, moving: false, acting: 0,
  }
  s.entities[r.id] = r
  home.homeOf.push(r.id)
  stat(s, 'residents')
  ctx.emit({ type: 'residentArrived', id: r.id, name })
  ctx.emit({ type: 'notice', playerId: null, text: `${name} moved into the ${BUILDINGS[home.type].name.toLowerCase()}!` })
  return r
}

system(70, (s, ctx) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building') continue
    const capacity = BUILDINGS[e.type].home?.residents ?? 0
    while (e.homeOf.length < capacity) spawnResident(s, e, ctx)
  }
})

onInteract('resident', (_s, p, r, ctx) => {
  ctx.emit({ type: 'openPanel', playerId: p.id, targetId: r.id })
})

// ---------------------------------------------------------------------------------------------
// Moving and acting

function dropCarry(s: GameState, r: ResidentEntity): void {
  if (!r.carrying) return
  const { item, qty } = r.carrying
  r.carrying = null
  const pile: PileEntity = { id: `e${s.nextId++}`, kind: 'pile', x: r.x, z: r.z, item, qty }
  s.entities[pile.id] = pile
}

function walkTo(s: GameState, r: ResidentEntity, goals: number[], then: WorkerTask, failReason: string): WorkerTask {
  const path = findPath(s, Math.floor(r.x), Math.floor(r.z), goals)
  if (!path) return idle(failReason)
  return { t: 'walk', path, step: 0, goals, nav: s.navVersion, then }
}

function entityApproach(s: GameState, e: Entity): number[] {
  if (e.kind === 'building' || e.kind === 'blueprint') return approachTiles(s, e.x, e.z, e.w, e.d)
  if (e.kind === 'tree' || e.kind === 'rock') return approachTiles(s, e.x, e.z)
  return [tileIndex(s, Math.floor(e.x), Math.floor(e.z))]
}

function act(targetId: EntityId | null, tile: number, action: WorkerAction): WorkerTask {
  return { t: 'act', targetId, tile, ticks: TUNING.workerActionTicks, action }
}

/** Walk to a building and act on it. */
function goAct(s: GameState, r: ResidentEntity, b: Entity, action: WorkerAction, failReason: string): WorkerTask {
  return walkTo(s, r, entityApproach(s, b), act(b.id, 0, action), failReason)
}

/** Stand at a building (sawyers, keepers, couriers waiting for work). */
function station(s: GameState, r: ResidentEntity, b: BuildingEntity, reason = ''): WorkerTask {
  if (distanceToEntity(b, r.x, r.z) <= TUNING.interactReach - 0.3) return idle(reason)
  return walkTo(s, r, entityApproach(s, b), idle(reason), `Can't reach the ${BUILDINGS[b.type].name.toLowerCase()}`)
}

// ---------------------------------------------------------------------------------------------
// Planning

/** Carry a claimed delivery: fetch it, then hand it over. Null when there is nothing to carry on. */
function continueDelivery(s: GameState, r: ResidentEntity, work: boolean): WorkerTask | null {
  const d = findDelivery(s, r.deliveryId)
  if (!d || d.claim?.by !== r.id) {
    r.deliveryId = null
    return null
  }
  if (!d.claim.picked) {
    const src = s.entities[d.claim.from]
    if (!work || !src) {
      releaseClaim(s, r) // not started yet: it keeps its place for tomorrow or someone else
      return null
    }
    const t = goAct(s, r, src, 'pickup', "Can't reach the pick-up")
    if (t.t === 'idle') releaseUnreachable(s, r)
    return t
  }
  const dest = s.entities[d.claim.to]
  if (!dest) {
    // The destination is gone: the job is over, and the goods go to storage.
    s.deliveries = s.deliveries.filter((x) => x.id !== d.id)
    r.deliveryId = null
    return null
  }
  const t = goAct(s, r, dest, 'deliver', "Can't reach the destination")
  if (t.t === 'idle') releaseUnreachable(s, r)
  return t
}

/** Put whatever is in hand away: a forester into their hut, anyone else into storage, else a pile. */
function storeCarry(s: GameState, r: ResidentEntity, w: BuildingEntity | null): WorkerTask {
  const c = r.carrying
  if (!c) return idle('', 1)
  if (w && roleOf(w) === 'forester' && roomAt(w, c.item) > 0) return goAct(s, r, w, 'deliver', "Can't reach the hut")
  let best: BuildingEntity | null = null
  let bd = Infinity
  for (const b of storages(s)) {
    if (roomAt(b, c.item) <= 0) continue
    const d = distanceToEntity(b, r.x, r.z)
    if (d < bd) { bd = d; best = b }
  }
  if (!best || !findPath(s, Math.floor(r.x), Math.floor(r.z), entityApproach(s, best))) {
    dropCarry(s, r) // nowhere to put it: never lost, it waits as a pile
    return idle('', 1)
  }
  return goAct(s, r, best, 'deliver', "Can't reach the storage")
}

function goHome(s: GameState, r: ResidentEntity): WorkerTask {
  const home = building(s, r.homeId)
  if (!home) return idle('', RETRY * 4)
  if (distanceToEntity(home, r.x, r.z) <= 1.2) {
    r.atHome = true
    return { t: 'home' }
  }
  return walkTo(s, r, entityApproach(s, home), { t: 'home' }, "Can't reach home")
}

function goToSquare(s: GameState, r: ResidentEntity): WorkerTask {
  const tile = squareTile(s, idNum(r.id))
  if (tile === null) return idle('', RETRY * 3)
  const [x, z] = tileXZ(s, tile)
  if (Math.floor(r.x) === x && Math.floor(r.z) === z) return idle('', RETRY * 3)
  return walkTo(s, r, [tile], idle('', RETRY * 3), '')
}

/** Candidates nearest first (ties by id), so a worker can skip ones it can't reach. */
function byDistance<T extends Entity>(list: T[], r: ResidentEntity): T[] {
  const d = (e: T) => {
    const [cx, cz] = entityCenter(e)
    return Math.hypot(cx - r.x, cz - r.z)
  }
  return list.sort((a, b) => d(a) - d(b) || idNum(a.id) - idNum(b.id))
}

const MAX_TRIES = 6 // nearest candidates tried before giving up for now

function hutTreesNear(s: GameState, r: ResidentEntity, hut: BuildingEntity): TreeEntity[] {
  return byDistance(Object.values(s.entities).filter((e): e is TreeEntity => e.kind === 'tree' && e.stage === 'tree' && inHutRadius(hut, e.x, e.z)), r)
}

function saplingPilesNear(s: GameState, r: ResidentEntity, hut: BuildingEntity): PileEntity[] {
  return byDistance(Object.values(s.entities).filter((e): e is PileEntity =>
    e.kind === 'pile' && e.item === 'sapling' && inHutRadius(hut, Math.floor(e.x), Math.floor(e.z))), r)
}

/** Walk to the first reachable candidate and act on it, or null if none of the nearest can be reached. */
function firstReachable(s: GameState, r: ResidentEntity, list: Entity[], action: WorkerAction): WorkerTask | null {
  for (const e of list.slice(0, MAX_TRIES)) {
    const tile = e.kind === 'tree' ? tileIndex(s, e.x, e.z) : 0
    const t = walkTo(s, r, entityApproach(s, e), act(e.id, tile, action), '')
    if (t.t === 'walk') return t
  }
  return null
}

const OUTPUT_FULL = 'Output full: build a crate'

/** Foresters replant first, then chop within the hut's radius, storing what they gather in the hut. */
function planForester(s: GameState, r: ResidentEntity, hut: BuildingEntity): WorkerTask {
  const c = r.carrying
  if (c?.item === 'sapling') {
    const spot = hutPlantSpot(s, hut, r.x, r.z)
    if (spot >= 0) {
      const [x, z] = tileXZ(s, spot)
      return walkTo(s, r, approachTiles(s, x, z), act(null, spot, 'plant'), "Can't reach the planting spot")
    }
    return storeCarry(s, r, hut)
  }
  if (c?.item === 'log') {
    const chop = c.qty < TUNING.foresterCarryLogs ? firstReachable(s, r, hutTreesNear(s, r, hut), 'chop') : null
    if (chop) return chop
    if (roomAt(hut, 'log') > 0) return goAct(s, r, hut, 'deliver', "Can't reach the hut")
    return idle(OUTPUT_FULL)
  }
  if (c) return storeCarry(s, r, hut)
  const canPlant = hutPlantSpot(s, hut, r.x, r.z) >= 0
  if (canPlant || roomAt(hut, 'sapling') > 0) {
    const gather = firstReachable(s, r, saplingPilesNear(s, r, hut), 'pickup')
    if (gather) return gather
  }
  if (countItem(hut.out, 'sapling') > 0 && canPlant) return goAct(s, r, hut, 'pickup', "Can't reach the hut")
  if (roomAt(hut, 'log') <= 0) return idle(OUTPUT_FULL)
  const trees = hutTreesNear(s, r, hut)
  if (!trees.length) return idle('No trees ready nearby')
  return firstReachable(s, r, trees, 'chop') ?? idle("Can't reach any trees")
}

export function plan(s: GameState, r: ResidentEntity): WorkerTask {
  const work = isOpenFor(s, building(s, r.workplaceId))
  // A claimed delivery comes first; once the goods are in hand it is finished even after dusk.
  if (r.deliveryId) {
    const t = continueDelivery(s, r, work)
    if (t) return t
  }
  const w = building(s, r.workplaceId)
  if (r.workplaceId && !w) r.workplaceId = null
  const role = w ? roleOf(w) : null
  if (r.carrying && !(work && role === 'forester')) return storeCarry(s, r, w)
  if (!work) return goHome(s, r)
  r.atHome = false
  if (!w || !role) return goToSquare(s, r)
  if (r.actionsToday >= TUNING.dailyActionCap) return station(s, r, w, 'Done for the day')
  // Scheduled nap (napper quirk): sit for a while after lunch, once a day.
  if (r.quirk === 'napper' && !r.nappedToday && timeOfDay(s) >= NAP_AT) {
    r.nappedToday = true
    return { t: 'nap', ticks: TUNING.napTicks }
  }
  if (role === 'courier') {
    if (claimNext(s, r)) return continueDelivery(s, r, work) ?? station(s, r, w)
    return station(s, r, w)
  }
  // Staff fallback: carry a delivery from our own workplace that no courier took in time.
  if (!r.carrying && claimNext(s, r, w.id)) {
    const t = continueDelivery(s, r, work)
    if (t) return t
  }
  if (role === 'forester') return planForester(s, r, w)
  return station(s, r, w) // sawyers and keepers work by being there; production and the stall do the rest
}

// ---------------------------------------------------------------------------------------------
// Doing

function doAction(s: GameState, r: ResidentEntity, a: Extract<WorkerTask, { t: 'act' }>, ctx: SimContext): WorkerTask | null {
  const target = a.targetId ? s.entities[a.targetId] : undefined
  r.actionsToday++
  switch (a.action) {
    case 'chop': {
      if (!target || target.kind !== 'tree' || target.stage !== 'tree') return null
      const felled = chopTree(s, target, ctx, r.x, r.z)
      if (!felled) return act(target.id, a.tile, 'chop') // keep chopping the same tree
      // Gather the logs that just fell (saplings stay as a pile to pick up for replanting).
      for (const e of Object.values(s.entities)) {
        if (e.kind !== 'pile' || e.item !== 'log' || Math.hypot(e.x - (target.x + 0.5), e.z - (target.z + 0.5)) > 1.3) continue
        if (r.carrying && r.carrying.item !== 'log') break
        const have = r.carrying?.qty ?? 0
        const take = Math.min(e.qty, TUNING.courierCarry - have)
        if (take <= 0) break
        r.carrying = { item: 'log', qty: have + take }
        e.qty -= take
        if (e.qty <= 0) delete s.entities[e.id]
      }
      stat(s, 'workerTreesFelled')
      const hut = building(s, r.workplaceId)
      if (hut) hut.today++
      return null
    }
    case 'plant': {
      const [x, z] = tileXZ(s, a.tile)
      if (!r.carrying || r.carrying.item !== 'sapling' || !canPlantAt(s, x, z)) return null
      plantSapling(s, x, z)
      r.carrying.qty--
      if (r.carrying.qty <= 0) r.carrying = null
      stat(s, 'workerSaplingsPlanted')
      return null
    }
    case 'pickup': {
      if (!target) return null
      if (target.kind === 'pile') {
        if (r.carrying && r.carrying.item !== target.item) return null
        const have = r.carrying?.qty ?? 0
        const take = Math.min(target.qty, TUNING.courierCarry - have)
        r.carrying = { item: target.item, qty: have + take }
        target.qty -= take
        if (target.qty <= 0) delete s.entities[target.id]
        return null
      }
      if (target.kind !== 'building') return null
      const d = findDelivery(s, r.deliveryId)
      if (d?.claim?.by === r.id && !d.claim.picked) {
        const n = takeFrom(target, d.item, Math.min(d.qty, TUNING.courierCarry))
        if (n > 0) {
          r.carrying = { item: d.item, qty: n }
          d.claim.picked = true
        } else releaseClaim(s, r)
        return null
      }
      // A forester fetching saplings from their hut to plant.
      if (target.type === 'foresterHut' && !r.carrying) {
        const n = takeFrom(target, 'sapling', SAPLINGS_PER_TRIP)
        if (n > 0) r.carrying = { item: 'sapling', qty: n }
      }
      return null
    }
    case 'deliver': {
      if (!target || !r.carrying) return null
      const given = giveTo(target, r.carrying.item, r.carrying.qty)
      r.carrying.qty -= given
      if (r.carrying.qty <= 0) r.carrying = null
      const d = findDelivery(s, r.deliveryId)
      if (d?.claim?.by === r.id && d.claim.picked && d.claim.to === target.id) {
        completeDelivery(s, d, given)
        r.deliveryId = null
        if (given > 0) {
          stat(s, 'workerDeliveries')
          const w = building(s, r.workplaceId)
          if (w && roleOf(w) === 'courier') w.today++
        }
      }
      if (given > 0) {
        const [cx, cz] = entityCenter(target)
        ctx.emit({ type: 'deliver', x: cx, z: cz })
      }
      return null
    }
  }
}

/** Advance along the current path: still walking, arrived, or the way is now blocked. */
function stepWalk(s: GameState, r: ResidentEntity, w: Extract<WorkerTask, { t: 'walk' }>): 'walking' | 'arrived' | 'blocked' {
  if (w.nav !== s.navVersion) {
    // Walkability changed (something was built, moved or removed): re-route, to the target's
    // current position if it is an entity (a moved building), otherwise to the same goals.
    const targetId = w.then.t === 'act' ? w.then.targetId : null
    const target = targetId ? s.entities[targetId] : undefined
    if (targetId && !target) return 'blocked'
    if (target) w.goals = entityApproach(s, target)
    const path = findPath(s, Math.floor(r.x), Math.floor(r.z), w.goals)
    if (!path) return 'blocked'
    w.path = path
    w.step = 0
    w.nav = s.navVersion
  }
  let budget = (TUNING.workerSpeed * tileSpeed(s, Math.floor(r.x), Math.floor(r.z))) / TICK_HZ
  while (budget > 0 && w.step < w.path.length) {
    const i = w.path[w.step] as number
    const tx = (i % s.map.w) + 0.5
    const tz = Math.floor(i / s.map.w) + 0.5
    const dx = tx - r.x
    const dz = tz - r.z
    const d = Math.hypot(dx, dz)
    if (d > 1e-6) r.facing = Math.atan2(dx, dz)
    if (d <= budget) {
      r.x = tx
      r.z = tz
      budget -= d
      w.step++
    } else {
      r.x += (dx / d) * budget
      r.z += (dz / d) * budget
      budget = 0
    }
  }
  r.moving = w.step < w.path.length
  return w.step >= w.path.length ? 'arrived' : 'walking'
}

/** Workers act only on what is within reach, like the player. */
function inReach(s: GameState, r: ResidentEntity, a: Extract<WorkerTask, { t: 'act' }>): boolean {
  const t = a.targetId ? s.entities[a.targetId] : undefined
  if (a.targetId && !t) return false
  const d = t ? distanceToEntity(t, r.x, r.z) : Math.hypot((a.tile % s.map.w) + 0.5 - r.x, Math.floor(a.tile / s.map.w) + 0.5 - r.z)
  return d <= TUNING.interactReach
}

function faceTarget(s: GameState, r: ResidentEntity, a: Extract<WorkerTask, { t: 'act' }>): void {
  const t = a.targetId ? s.entities[a.targetId] : undefined
  const [cx, cz] = t ? entityCenter(t) : [(a.tile % s.map.w) + 0.5, Math.floor(a.tile / s.map.w) + 0.5]
  if (Math.hypot(cx - r.x, cz - r.z) > 0.05) r.facing = Math.atan2(cx - r.x, cz - r.z)
}

export function tickResident(s: GameState, r: ResidentEntity, ctx: SimContext): void {
  r.moving = false
  if (r.acting > 0) r.acting--
  const t = r.task
  switch (t.t) {
    case 'walk': {
      const step = stepWalk(s, r, t)
      if (step === 'blocked') r.task = plan(s, r)
      else if (step === 'arrived') {
        if (t.then.t === 'home') {
          r.atHome = true
          r.task = t.then
        } else r.task = t.then.t === 'act' ? t.then : t.then.t === 'idle' && !t.then.reason ? plan(s, r) : t.then
      }
      return
    }
    case 'act':
      if (!inReach(s, r, t)) {
        r.task = plan(s, r) // the target moved, or the walk ended short of it
        return
      }
      faceTarget(s, r, t)
      r.acting = 2
      if (--t.ticks > 0) return
      r.task = doAction(s, r, t, ctx) ?? plan(s, r)
      return
    case 'nap':
      if (--t.ticks <= 0) r.task = plan(s, r)
      return
    case 'idle':
      // Dusk interrupts waiting so everyone heads home on time.
      if (--t.wait <= 0 || crossedTime(s, TUNING.duskAt) || crossedTime(s, TUNING.duskAt + TUNING.eveningHours)) r.task = plan(s, r)
      return
    case 'home':
      if (isWorkday(s)) {
        r.atHome = false
        r.task = plan(s, r)
      }
      return
  }
}

system(65, (s, ctx) => {
  // New day: reset the daily output budget and quirk schedules.
  if (crossedTime(s, 0)) for (const r of residents(s)) { r.actionsToday = 0; r.nappedToday = false }
  for (const r of residents(s)) tickResident(s, r, ctx)
})

/** Is this resident waiting because something is wrong (shows the idle indicator)? */
export function blockedReason(r: ResidentEntity): string | null {
  return r.task.t === 'idle' && r.task.reason ? r.task.reason : null
}

export function residentStatus(r: ResidentEntity): string {
  if (r.atHome) return 'At home'
  if (r.task.t === 'nap') return 'Napping'
  const blocked = blockedReason(r)
  if (blocked) return blocked
  if (r.carrying) return `Carrying ${r.carrying.qty} ${ITEMS[r.carrying.item].name.toLowerCase()}${r.carrying.qty === 1 ? '' : 's'}`
  if (!r.workplaceId) return 'Looking for work'
  if (r.deliveryId) return 'Fetching goods'
  return r.task.t === 'walk' ? 'On the way' : 'Working'
}

/** Townsfolk's home, for the UI. */
export function homeOf(s: GameState, r: ResidentEntity): BuildingEntity | null {
  return building(s, r.homeId)
}

export { townSquare }
