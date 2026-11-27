// Townsfolk: cottages bring residents, residents learn jobs by watching the player, then do them
// on their own along the quickest routes, with harmless scheduled quirks (workers spec).
import { on } from '../commands'
import { onDemonstration, stat } from '../hooks'
import { addItem, countItem, removeItem, spaceFor } from '../inventory'
import { approachTiles, findPath } from '../path'
import { pick } from '../rng'
import type { SimContext } from '../sim'
import { system } from '../systems'
import { timeOfDay } from '../time'
import { ITEMS, TICK_HZ, TUNING } from '../tuning'
import type {
  BuildingEntity, Entity, EntityId, GameState, ItemKind, Job, JobKind, PileEntity, Quirk, ResidentEntity, TreeEntity, WorkerAction, WorkerTask,
} from '../types'
import { distanceToEntity, entityCenter, inBounds, isWalkable, newId, tileIndex, tileSpeed } from '../world'
import { remainingNeeds } from './building'
import { priceOf } from './economy'
import { onInteract } from './interact'
import { feedSawmill } from './production'
import { canPlantAt, chopTree, plantSapling } from './trees'

export const RESIDENT_NAMES = ['Maple', 'Juniper', 'Otis', 'Pip', 'Hazel', 'Bram', 'Wren', 'Clem', 'Dot', 'Fig', 'Rosie', 'Moss', 'Tansy', 'Bo', 'Lark', 'Sage']
export const TOWNSFOLK_MODELS = ['characterFemaleD', 'characterMaleD', 'characterFemaleE', 'characterMaleE', 'characterFemaleF', 'characterMaleF', 'characterMaleG', 'characterKnight', 'characterAlien']
export const QUIRKS: Quirk[] = ['hummer', 'waver', 'napper', 'headCarrier']
export const JOB_NAMES: Record<JobKind, string> = { chopper: 'Chopper', planter: 'Planter', courier: 'Courier', stallKeeper: 'Stall keeper' }
export const QUIRK_TEXT: Record<Quirk, string> = {
  hummer: 'Hums while working',
  waver: 'Waves when you pass by',
  napper: 'Naps under a tree after lunch',
  headCarrier: 'Carries things on their head',
}

/** Most work actions a resident does in one day. Quirks fit in the remaining slack, so output is unchanged. */
export const DAILY_ACTION_CAP = 140
const NAP_AT = 0.55 // time of day: just after lunch (13:12)
const RETRY = 40 // ticks between idle retries
const CARRY_DELIVER_AT = 12

const idle = (reason: string, wait = RETRY): WorkerTask => ({ t: 'idle', reason, wait })

export function residents(s: GameState): ResidentEntity[] {
  return Object.values(s.entities).filter((e): e is ResidentEntity => e.kind === 'resident')
}

export function dayFraction(s: GameState): number {
  return (s.tick % TUNING.dayTicks) / TUNING.dayTicks
}

// ---------------------------------------------------------------------------------------------
// Arrival

function edgeSpawn(s: GameState, tx: number, tz: number): [number, number] {
  const { w, h } = s.map
  const candidates: [number, number][] = []
  for (let i = 0; i < w; i++) candidates.push([i, 0], [i, h - 1])
  for (let i = 0; i < h; i++) candidates.push([0, i], [w - 1, i])
  candidates.sort((a, b) => Math.hypot(a[0] - tx, a[1] - tz) - Math.hypot(b[0] - tx, b[1] - tz))
  for (const [x, z] of candidates.slice(0, 200)) if (isWalkable(s, x, z)) return [x, z]
  return [tx, tz]
}

export function spawnResident(s: GameState, cottage: BuildingEntity, ctx: SimContext): ResidentEntity {
  const n = s.residentsArrived++
  const name = RESIDENT_NAMES[n % RESIDENT_NAMES.length] as string
  const goals = approachTiles(s, cottage.x, cottage.z, cottage.w, cottage.d)
  let [sx, sz] = edgeSpawn(s, cottage.x, cottage.z)
  let path = findPath(s, sx, sz, goals)
  if (!path) {
    // Unreachable from the edge (e.g. an island): appear at the door instead.
    const g = goals[0] ?? tileIndex(s, cottage.x, cottage.z + cottage.d)
    sx = g % s.map.w
    sz = Math.floor(g / s.map.w)
    path = []
  }
  // Townsfolk never wear the same look as a mayor.
  const mayorLooks = new Set(Object.values(s.players).map((p) => p.character))
  const looks = TOWNSFOLK_MODELS.filter((m) => !mayorLooks.has(m))
  const r: ResidentEntity = {
    id: newId(s), kind: 'resident', name,
    character: looks[n % looks.length] as string,
    quirk: pick(s.rng, QUIRKS),
    homeId: cottage.id, x: sx + 0.5, z: sz + 0.5, facing: 0,
    job: null, offer: null, demos: {}, carrying: null,
    task: { t: 'walk', path, step: 0, goals, nav: s.navVersion, then: idle('', RETRY) },
    actionsToday: 0, nappedToday: false, moving: false, acting: 0,
  }
  s.entities[r.id] = r
  cottage.residentId = r.id
  stat(s, 'residents')
  ctx.emit({ type: 'residentArrived', id: r.id, name })
  ctx.emit({ type: 'notice', playerId: null, text: `${name} moved into the cottage!` })
  return r
}

system(70, (s, ctx) => {
  for (const e of Object.values(s.entities)) {
    if (e.kind === 'building' && e.type === 'cottage' && !e.residentId) spawnResident(s, e, ctx)
  }
})

// ---------------------------------------------------------------------------------------------
// Learning by watching

onDemonstration((s, job, x, z, ctx) => {
  if (s.unlockedJobs.includes(job)) return // already learned town-wide: assign directly instead
  for (const r of residents(s)) {
    if (r.job || r.offer) continue
    if (Math.hypot(r.x - x, r.z - z) > TUNING.watchRadius) continue
    r.demos[job] = (r.demos[job] ?? 0) + 1
    if ((r.demos[job] ?? 0) >= TUNING.demonstrationsToLearn[job]) {
      r.offer = job
      ctx.emit({ type: 'offer', residentId: r.id, job })
      ctx.emit({ type: 'notice', playerId: null, text: `${r.name}: "I can do that!"` })
    }
  }
})

function getResident(s: GameState, id: EntityId): ResidentEntity | null {
  const e = s.entities[id]
  return e && e.kind === 'resident' ? e : null
}

/** Default job parameters, so an accepted offer starts working at once. */
function defaultJob(s: GameState, r: ResidentEntity, kind: JobKind, near: { x: number; z: number }): Job {
  const job: Job = { kind, area: [], from: null, to: null, stallId: null }
  if (kind === 'chopper' || kind === 'planter') job.area = tilesAround(s, Math.floor(near.x), Math.floor(near.z), 7)
  if (kind === 'courier') {
    const from = nearest(s, r, (e) => e.kind === 'building' && (e.type === 'sawmill' || e.type === 'crate' || e.type === 'storageShed'))
    const to = from && nearest(s, r, (e) => e.id !== from.id && ((e.kind === 'building' && ['crate', 'storageShed', 'marketStall'].includes(e.type)) || e.kind === 'blueprint'))
    job.from = from?.id ?? null
    job.to = to?.id ?? null
  }
  if (kind === 'stallKeeper') {
    const stall = nearest(s, r, (e) => e.kind === 'building' && e.type === 'marketStall' && !e.keeperId) as BuildingEntity | null
    job.stallId = stall?.id ?? null
  }
  return job
}

function tilesAround(s: GameState, cx: number, cz: number, radius: number): number[] {
  const out: number[] = []
  for (let z = cz - radius; z <= cz + radius; z++) for (let x = cx - radius; x <= cx + radius; x++) {
    if (inBounds(s, x, z) && Math.hypot(x - cx, z - cz) <= radius) out.push(tileIndex(s, x, z))
  }
  return out
}

function nearest(s: GameState, r: ResidentEntity, pred: (e: Entity) => boolean): Entity | null {
  let best: Entity | null = null
  let bd = Infinity
  for (const e of Object.values(s.entities)) {
    if (!pred(e)) continue
    const d = distanceToEntity(e, r.x, r.z)
    if (d < bd || (d === bd && best && e.id < best.id)) { bd = d; best = e }
  }
  return best
}

function assign(s: GameState, r: ResidentEntity, job: Job, ctx: SimContext): void {
  // A new kind of job starts empty-handed: the old load would be lost or block the new work.
  if (r.carrying && r.job?.kind !== job.kind) dropCarry(s, r)
  releaseJob(s, r)
  r.job = job
  r.offer = null
  if (job.kind === 'stallKeeper' && job.stallId) {
    const stall = s.entities[job.stallId]
    if (stall?.kind === 'building') stall.keeperId = r.id
  }
  r.task = idle('', 1)
  stat(s, 'jobsAssigned')
  ctx.emit({ type: 'jobAssigned', residentId: r.id, job: job.kind })
}

function releaseJob(s: GameState, r: ResidentEntity): void {
  if (r.job?.kind === 'stallKeeper' && r.job.stallId) {
    const stall = s.entities[r.job.stallId]
    if (stall?.kind === 'building' && stall.keeperId === r.id) stall.keeperId = null
  }
  r.job = null
}

function acceptOffer(s: GameState, r: ResidentEntity, playerId: string, ctx: SimContext): string | void {
  if (!r.offer) return `${r.name} has nothing to offer right now`
  const kind = r.offer
  if (!s.unlockedJobs.includes(kind)) s.unlockedJobs.push(kind)
  const p = s.players[playerId]
  assign(s, r, defaultJob(s, r, kind, p ? { x: p.x, z: p.z } : { x: r.x, z: r.z }), ctx)
}

onInteract(
  'resident',
  (s, p, r, ctx) => {
    if (r.offer) return acceptOffer(s, r, p.id, ctx)
    ctx.emit({ type: 'openPanel', playerId: p.id, targetId: r.id })
  },
)

on('acceptOffer', (s, cmd, ctx) => {
  const r = getResident(s, cmd.residentId)
  if (!r) return 'No such townsperson'
  return acceptOffer(s, r, cmd.playerId, ctx)
})

on('declineOffer', (s, cmd) => {
  const r = getResident(s, cmd.residentId)
  if (!r) return 'No such townsperson'
  if (!r.offer) return 'Nothing to decline'
  r.demos[r.offer] = 0 // stays learnable later
  r.offer = null
})

on('assignJob', (s, cmd, ctx, p) => {
  const r = getResident(s, cmd.residentId)
  if (!r) return 'No such townsperson'
  if (!s.unlockedJobs.includes(cmd.job)) return `Show someone how to be a ${JOB_NAMES[cmd.job].toLowerCase()} first`
  assign(s, r, defaultJob(s, r, cmd.job, { x: p.x, z: p.z }), ctx)
})

on('unassignJob', (s, cmd) => {
  const r = getResident(s, cmd.residentId)
  if (!r) return 'No such townsperson'
  if (!r.job) return `${r.name} has no job`
  releaseJob(s, r)
  if (r.carrying) dropCarry(s, r)
  r.task = idle('', RETRY)
})

on('setWorkArea', (s, cmd) => {
  const r = getResident(s, cmd.residentId)
  if (!r?.job || (r.job.kind !== 'chopper' && r.job.kind !== 'planter')) return 'Only choppers and planters have work areas'
  const tiles = [...new Set(cmd.tiles)].filter((i) => Number.isInteger(i) && i >= 0 && i < s.map.terrain.length)
  if (!tiles.length) return 'Paint at least one tile'
  if (tiles.length > TUNING.workAreaMaxTiles) return `Work areas can be at most ${TUNING.workAreaMaxTiles} tiles`
  r.job.area = tiles
  r.task = idle('', 1)
})

on('setCourierRoute', (s, cmd) => {
  const r = getResident(s, cmd.residentId)
  if (r?.job?.kind !== 'courier') return 'Only couriers have routes'
  const from = s.entities[cmd.from]
  const to = s.entities[cmd.to]
  if (!from || from.kind !== 'building' || !['sawmill', 'crate', 'storageShed'].includes(from.type)) return 'Couriers pick up from a sawmill, crate or shed'
  if (!to || cmd.to === cmd.from || !(to.kind === 'blueprint' || (to.kind === 'building' && ['sawmill', 'crate', 'storageShed', 'marketStall'].includes(to.type)))) {
    return 'Couriers deliver to a blueprint, sawmill, crate, shed or market stall'
  }
  r.job.from = cmd.from
  r.job.to = cmd.to
  r.task = idle('', 1)
})

on('setStall', (s, cmd) => {
  const r = getResident(s, cmd.residentId)
  if (r?.job?.kind !== 'stallKeeper') return 'Only stall keepers mind stalls'
  const stall = s.entities[cmd.stallId]
  if (!stall || stall.kind !== 'building' || stall.type !== 'marketStall') return 'Pick a market stall'
  if (stall.keeperId && stall.keeperId !== r.id) return 'That stall already has a keeper'
  releaseJob(s, r)
  r.job = { kind: 'stallKeeper', area: [], from: null, to: null, stallId: stall.id }
  stall.keeperId = r.id
  r.task = idle('', 1)
})

// ---------------------------------------------------------------------------------------------
// Doing the work

function dropCarry(s: GameState, r: ResidentEntity): void {
  if (!r.carrying) return
  const { item, qty } = r.carrying
  r.carrying = null
  const pile: PileEntity = { id: newId(s), kind: 'pile', x: r.x, z: r.z, item, qty }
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

/** What a destination will accept, and how many. */
function acceptsAt(_s: GameState, dest: Entity, item: ItemKind): number {
  if (dest.kind === 'blueprint') return remainingNeeds(dest)[item] ?? 0
  if (dest.kind !== 'building') return 0
  switch (dest.type) {
    case 'sawmill': return item === 'log' ? TUNING.sawmillInputCap - dest.logsIn : 0
    case 'marketStall': return priceOf(item) !== null ? spaceFor(dest.storage, item) : 0
    case 'crate':
    case 'storageShed': return spaceFor(dest.storage, item)
    default: return 0
  }
}

/** Items a source can hand out, as [item, qty] pairs. */
function offeredAt(src: Entity): [ItemKind, number][] {
  if (src.kind !== 'building') return []
  if (src.type === 'sawmill') return src.planksOut > 0 ? [['plank', src.planksOut]] : []
  if (src.type === 'crate' || src.type === 'storageShed') {
    const out: [ItemKind, number][] = []
    for (const sl of src.storage) if (sl) out.push([sl.item, sl.qty])
    return out
  }
  return []
}

function takeFrom(src: BuildingEntity, item: ItemKind, qty: number): number {
  if (src.type === 'sawmill') {
    const n = Math.min(qty, src.planksOut)
    src.planksOut -= n
    return n
  }
  return removeItem(src.storage, item, qty)
}

function giveTo(s: GameState, dest: Entity, item: ItemKind, qty: number): number {
  const n = Math.min(qty, acceptsAt(s, dest, item))
  if (n <= 0) return 0
  if (dest.kind === 'blueprint') dest.delivered[item] = (dest.delivered[item] ?? 0) + n
  else if (dest.kind === 'building') {
    if (dest.type === 'sawmill') feedSawmill(dest, n)
    else addItem(dest.storage, item, n)
  }
  return n
}


function nearestTreeInArea(s: GameState, r: ResidentEntity, job: Job): TreeEntity | null {
  const area = new Set(job.area)
  let best: TreeEntity | null = null
  let bd = Infinity
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'tree' || e.stage !== 'tree' || !area.has(tileIndex(s, e.x, e.z))) continue
    const d = Math.hypot(e.x + 0.5 - r.x, e.z + 0.5 - r.z)
    if (d < bd) { bd = d; best = e }
  }
  return best
}

/** Nearest place a chopper can drop logs: a sawmill with room, or storage with room. */
function logSink(s: GameState, r: ResidentEntity): Entity | null {
  return nearest(s, r, (e) => e.kind === 'building' && (e.type === 'sawmill' || e.type === 'crate' || e.type === 'storageShed') && acceptsAt(s, e, 'log') > 0)
}

function planChopper(s: GameState, r: ResidentEntity, job: Job): WorkerTask {
  const carrying = r.carrying?.item === 'log' ? r.carrying.qty : 0
  const tree = carrying >= CARRY_DELIVER_AT ? null : nearestTreeInArea(s, r, job)
  if (carrying > 0 && (!tree || carrying >= CARRY_DELIVER_AT)) {
    const sink = logSink(s, r)
    if (!sink) return idle('Needs a sawmill or crate with room for logs')
    return walkTo(s, r, entityApproach(s, sink), act(sink.id, 0, 'deliver'), "Can't reach the sawmill or crate")
  }
  if (!tree) return idle('No trees ready in the work area')
  return walkTo(s, r, entityApproach(s, tree), act(tree.id, tileIndex(s, tree.x, tree.z), 'chop'), "Can't reach any trees")
}

function planPlanter(s: GameState, r: ResidentEntity, job: Job): WorkerTask {
  const saplings = r.carrying?.item === 'sapling' ? r.carrying.qty : 0
  if (saplings === 0) {
    const area = new Set(job.area)
    const pile = nearest(s, r, (e) => e.kind === 'pile' && e.item === 'sapling' && area.has(tileIndex(s, Math.floor(e.x), Math.floor(e.z))))
    const store = pile ?? nearest(s, r, (e) => e.kind === 'building' && (e.type === 'crate' || e.type === 'storageShed') && countItem(e.storage, 'sapling') > 0)
    if (!store) return idle('Needs saplings (in the work area or a crate)')
    return walkTo(s, r, entityApproach(s, store), act(store.id, 0, 'pickup'), "Can't reach the saplings")
  }
  let bestTile = -1
  let bd = Infinity
  for (const i of job.area) {
    const x = i % s.map.w
    const z = Math.floor(i / s.map.w)
    if (!canPlantAt(s, x, z)) continue
    const d = Math.hypot(x + 0.5 - r.x, z + 0.5 - r.z)
    if (d < bd) { bd = d; bestTile = i }
  }
  if (bestTile < 0) return idle('No free grass to plant on in the work area')
  const x = bestTile % s.map.w
  const z = Math.floor(bestTile / s.map.w)
  return walkTo(s, r, approachTiles(s, x, z), act(null, bestTile, 'plant'), "Can't reach the planting spot")
}

/** Could this destination ever take `item` (as opposed to being full right now)? */
function canEverAccept(dest: Entity, item: ItemKind): boolean {
  if (dest.kind === 'blueprint') return (remainingNeeds(dest)[item] ?? 0) > 0
  if (dest.kind !== 'building') return false
  switch (dest.type) {
    case 'sawmill': return item === 'log'
    case 'marketStall': return priceOf(item) !== null
    case 'crate':
    case 'storageShed': return true
    default: return false
  }
}

function takesDeliveries(dest: Entity): boolean {
  return dest.kind === 'blueprint' || (dest.kind === 'building' && ['sawmill', 'marketStall', 'crate', 'storageShed'].includes(dest.type))
}

function planCourier(s: GameState, r: ResidentEntity, job: Job): WorkerTask {
  const from = job.from ? s.entities[job.from] : undefined
  const to = job.to ? s.entities[job.to] : undefined
  if (!from || !to) return idle('Set a route: pick up from, deliver to')
  if (!takesDeliveries(to)) {
    // e.g. the route ended at a blueprint that is now a finished cottage.
    if (r.carrying) dropCarry(s, r)
    return idle('The destination no longer takes deliveries: set a new route')
  }
  if (r.carrying && !canEverAccept(to, r.carrying.item)) dropCarry(s, r) // left over from an older route
  if (r.carrying) {
    if (acceptsAt(s, to, r.carrying.item) <= 0) return idle('Destination is full right now')
    return walkTo(s, r, entityApproach(s, to), act(to.id, 0, 'deliver'), "Can't reach the destination")
  }
  const wanted = offeredAt(from).filter(([item]) => acceptsAt(s, to, item) > 0)
  if (!wanted.length) return idle('Nothing to carry right now')
  return walkTo(s, r, entityApproach(s, from), act(from.id, 0, 'pickup'), "Can't reach the pick-up spot")
}

function planStallKeeper(s: GameState, r: ResidentEntity, job: Job): WorkerTask {
  const stall = job.stallId ? s.entities[job.stallId] : undefined
  if (!stall || stall.kind !== 'building') return idle('Needs a market stall')
  if (distanceToEntity(stall, r.x, r.z) <= 1.2) return idle('', RETRY) // minding the stall
  return walkTo(s, r, entityApproach(s, stall), idle('', RETRY), "Can't reach the stall")
}

function plan(s: GameState, r: ResidentEntity): WorkerTask {
  const job = r.job
  if (!job) return idle('', RETRY * 2)
  if (r.actionsToday >= DAILY_ACTION_CAP) return idle('Done for the day', RETRY * 4)
  // Scheduled nap (napper quirk): sit for a while after lunch, once a day.
  const tod = timeOfDay(s)
  if (r.quirk === 'napper' && !r.nappedToday && tod >= NAP_AT && tod < TUNING.duskAt) {
    r.nappedToday = true
    return { t: 'nap', ticks: TUNING.napTicks }
  }
  switch (job.kind) {
    case 'chopper': return planChopper(s, r, job)
    case 'planter': return planPlanter(s, r, job)
    case 'courier': return planCourier(s, r, job)
    case 'stallKeeper': return planStallKeeper(s, r, job)
  }
}

function doAction(s: GameState, r: ResidentEntity, a: Extract<WorkerTask, { t: 'act' }>, ctx: SimContext): WorkerTask | null {
  const target = a.targetId ? s.entities[a.targetId] : undefined
  r.actionsToday++
  switch (a.action) {
    case 'chop': {
      if (!target || target.kind !== 'tree' || target.stage !== 'tree') return null
      const felled = chopTree(s, target, ctx, r.x, r.z)
      if (!felled) return act(target.id, a.tile, 'chop') // keep chopping the same tree
      // Gather the logs that just fell.
      for (const e of Object.values(s.entities)) {
        if (e.kind !== 'pile' || e.item !== 'log' || Math.hypot(e.x - (target.x + 0.5), e.z - (target.z + 0.5)) > 1.3) continue
        const have = r.carrying?.item === 'log' ? r.carrying.qty : 0
        if (r.carrying && r.carrying.item !== 'log') break
        const take = Math.min(e.qty, TUNING.courierCarry - have)
        if (take <= 0) break
        r.carrying = { item: 'log', qty: have + take }
        e.qty -= take
        if (e.qty <= 0) delete s.entities[e.id]
      }
      stat(s, 'workerTreesFelled')
      return null
    }
    case 'plant': {
      const x = a.tile % s.map.w
      const z = Math.floor(a.tile / s.map.w)
      if (!r.carrying || r.carrying.item !== 'sapling' || !canPlantAt(s, x, z)) return null
      plantSapling(s, x, z)
      r.carrying.qty--
      if (r.carrying.qty <= 0) r.carrying = null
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
      const job = r.job
      const dest = job?.kind === 'courier' && job.to ? s.entities[job.to] : undefined
      const choices = offeredAt(target).filter(([item]) => (job?.kind === 'planter' ? item === 'sapling' : dest ? acceptsAt(s, dest, item) > 0 : true))
      const choice = choices[0]
      if (!choice) return null
      const [item] = choice
      const limit = dest ? Math.min(TUNING.courierCarry, acceptsAt(s, dest, item)) : TUNING.courierCarry
      const n = takeFrom(target, item, limit)
      if (n > 0) r.carrying = { item, qty: n }
      return null
    }
    case 'deliver': {
      if (!target || !r.carrying) return null
      const n = giveTo(s, target, r.carrying.item, r.carrying.qty)
      r.carrying.qty -= n
      if (r.carrying.qty <= 0) r.carrying = null
      if (n > 0) {
        stat(s, 'workerDeliveries')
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
      else if (step === 'arrived') r.task = t.then.t === 'act' ? t.then : t.then.t === 'idle' && !t.then.reason ? plan(s, r) : t.then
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
      if (--t.wait <= 0) r.task = plan(s, r)
      return
  }
}

system(65, (s, ctx) => {
  // New day: reset the daily output budget and quirk schedules.
  if (s.tick % TUNING.dayTicks === 0) for (const r of residents(s)) { r.actionsToday = 0; r.nappedToday = false }
  for (const r of residents(s)) tickResident(s, r, ctx)
})

/** Is this resident waiting because something is wrong (shows the idle indicator)? */
export function blockedReason(r: ResidentEntity): string | null {
  return r.task.t === 'idle' && r.task.reason ? r.task.reason : null
}

export function residentStatus(r: ResidentEntity): string {
  if (r.offer) return `Wants to be a ${JOB_NAMES[r.offer].toLowerCase()}`
  if (r.task.t === 'nap') return 'Napping'
  const blocked = blockedReason(r)
  if (blocked) return blocked
  if (!r.job) return 'Watching you work'
  return r.task.t === 'walk' ? (r.carrying ? `Carrying ${r.carrying.qty} ${ITEMS[r.carrying.item].name.toLowerCase()}` : 'On the way') : 'Working'
}
