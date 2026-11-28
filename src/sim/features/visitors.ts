// Visitors (visitors spec; visitors-and-chains, Decision 4): people who arrive through a gateway by day,
// walk to the Town Square, shop at staffed stalls, rest near the square and leave the way they came.
// Their randomness comes from a hash of the seed, tick and gateway, not the town's RNG stream, so adding
// visitors never changes what the rest of the simulation rolls.
import { staffOnDuty, isEvening } from '../duty'
import { exitTile, gateways } from '../gateways'
import { stat } from '../hooks'
import { countItem } from '../inventory'
import { approachTiles, findPath } from '../path'
import { createRng, hashString, nextFloat, nextInt, type RngState } from '../rng'
import type { SimContext } from '../sim'
import { townSquare } from '../square'
import { system } from '../systems'
import { barTier, hasAbility } from '../tiers'
import { dayNumber, timeOfDay } from '../time'
import { TICK_HZ, TUNING, VISITOR_MENU } from '../tuning'
import type { BuildingEntity, GameState, ItemKind, VisitorEntity, VisitorMood, VisitorTask } from '../types'
import { distanceToEntity, tileIndex, tileSpeed } from '../world'
import { isUnlocked } from './building'
import { sellToVisitor } from './economy'
import { recipeAvailable } from './recipes'
import { effectiveSells } from './stock'

/** How many visitor looks the renderer has to choose from. */
export const VISITOR_LOOKS = 8

export function visitors(s: GameState): VisitorEntity[] {
  return Object.values(s.entities).filter((e): e is VisitorEntity => e.kind === 'visitor')
}

// ---------------------------------------------------------------------------------------------
// Hours, wants and arrivals

/** Visitors come (and stay) from just after dawn to an hour before dusk, or 2 hours after dusk with Evening hours. */
export function visitingHours(s: GameState): boolean {
  const t = timeOfDay(s)
  if (t >= TUNING.dawnAt + TUNING.visitorArriveFrom && t < TUNING.duskAt - TUNING.visitorArriveUntil) return true
  return hasAbility(s, 'eveningHours') && (t >= TUNING.duskAt - TUNING.visitorArriveUntil && t < TUNING.duskAt || isEvening(s))
}

/** Menu items the town can make now: their producer is unlocked and any recipe gate is met. */
export function makeableMenu(s: GameState): ItemKind[] {
  const can: Record<ItemKind, boolean> = {} as Record<ItemKind, boolean>
  can.bread = isUnlocked(s, 'bakery')
  can.applePie = isUnlocked(s, 'bakery') && recipeAvailable(s, 'applePie')
  can.birdhouse = isUnlocked(s, 'carpentryBench') || isUnlocked(s, 'craftWorkshop')
  can.lantern = isUnlocked(s, 'craftWorkshop')
  can.flowerPot = isUnlocked(s, 'craftWorkshop')
  return VISITOR_MENU.filter((item) => can[item])
}

/** A private random stream for one decision, from the seed, the tick and a label. */
function rngFor(s: GameState, label: string): RngState {
  return createRng(hashString(`${s.settings.seed}:visitor:${s.tick}:${label}`))
}

/** Ticks until a gateway's next single arrival: faster with each Tourism tier, with some jitter. */
function arrivalGap(s: GameState, rng: RngState): number {
  const base = (TUNING.visitorIntervalSecs / (1 + TUNING.visitorTierSpeedup * barTier(s, 'tourism'))) * TICK_HZ
  return Math.max(TICK_HZ, Math.round(base * (1 + TUNING.visitorJitter * (nextFloat(rng) * 2 - 1))))
}

const trainGap = () => Math.round((TUNING.trainEveryHours / 24) * TUNING.dayTicks)

function spawn(s: GameState, gatewayKey: string, tile: number, ctx: SimContext, rng: RngState, train: boolean): VisitorEntity {
  const menu = makeableMenu(s)
  const wants: ItemKind[] = []
  if (menu.length) {
    const n = menu.length > 1 && nextFloat(rng) < 0.4 ? 2 : 1
    const pool = [...menu]
    for (let k = 0; k < n; k++) wants.push(pool.splice(nextInt(rng, 0, pool.length - 1), 1)[0] as ItemKind)
  }
  const v: VisitorEntity = {
    id: `e${s.nextId++}`, kind: 'visitor',
    x: (tile % s.map.w) + 0.5, z: Math.floor(tile / s.map.w) + 0.5, facing: 0,
    look: nextInt(rng, 0, VISITOR_LOOKS - 1), gateway: gatewayKey,
    wants, bought: [], missed: [], arrived: s.tick, step: 'toSquare', task: null, moving: false, acting: 0,
  }
  s.entities[v.id] = v
  s.visitors.today++
  stat(s, 'visitors')
  ctx.emit({ type: 'visitorArrived', id: v.id, gateway: gatewayKey, train })
  return v
}

/**
 * The day's counters, and a first arrival time for each gateway that has none. Run quietly when a town
 * is created or upgraded, so its first tick changes nothing that wasn't already scheduled.
 */
export function scheduleVisitors(s: GameState): void {
  const day = dayNumber(s)
  if (s.visitors.day !== day) s.visitors = { ...s.visitors, day, today: 0, servedToday: 0 }
  for (const g of gateways(s)) {
    if (g.kind === 'trainStation') {
      s.visitors.next[`train:${g.key}`] ??= s.tick + trainGap()
      continue
    }
    // A new gateway's first visitor comes within one gap, not all at once.
    const rng = rngFor(s, g.key)
    s.visitors.next[g.key] ??= s.tick + Math.round(arrivalGap(s, rng) * nextFloat(rng))
  }
}

/** Once a second: the day's counters, then each gateway's arrivals (visitors spec). */
function arrivals(s: GameState, ctx: SimContext): void {
  scheduleVisitors(s)
  const max = s.settings.rules.maxVisitors
  let count = visitors(s).length
  const open = visitingHours(s)
  for (const g of gateways(s)) {
    if (g.kind === 'trainStation') {
      const key = `train:${g.key}`
      if (!open || s.tick < (s.visitors.next[key] as number)) continue
      s.visitors.next[key] = s.tick + trainGap()
      const rng = rngFor(s, key)
      for (let k = 0; k < TUNING.trainGroup && count < max; k++, count++) spawn(s, g.key, g.tile, ctx, rng, true)
      continue
    }
    const rng = rngFor(s, g.key)
    if (!open || count >= max || s.tick < (s.visitors.next[g.key] as number)) continue
    spawn(s, g.key, g.tile, ctx, rng, false)
    count++
    s.visitors.next[g.key] = s.tick + arrivalGap(s, rng)
  }
}

// ---------------------------------------------------------------------------------------------
// A visit: toSquare, shop, rest, leave

const tileOf = (s: GameState, v: VisitorEntity) => tileIndex(s, Math.floor(v.x), Math.floor(v.z))

function walk(s: GameState, v: VisitorEntity, goals: number[]): VisitorTask | null {
  const path = findPath(s, Math.floor(v.x), Math.floor(v.z), goals)
  return path ? { t: 'walk', path, step: 0, goals, nav: s.navVersion } : null
}

function squareTiles(s: GameState): number[] {
  const sq = townSquare(s)
  if (!sq) return []
  const out: number[] = []
  for (let dz = 0; dz < sq.d; dz++) for (let dx = 0; dx < sq.w; dx++) out.push(tileIndex(s, sq.x + dx, sq.z + dz))
  return out
}

/** The next wanted item not yet bought or given up on. */
const nextWant = (v: VisitorEntity): ItemKind | undefined => v.wants.find((i) => !v.bought.includes(i) && !v.missed.includes(i))

/** The nearest stall that employs a keeper, sells the item and has one (the keeper may have stepped away). */
function stallFor(s: GameState, v: VisitorEntity, item: ItemKind): BuildingEntity | null {
  let best: BuildingEntity | null = null
  let bd = Infinity
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || e.type !== 'marketStall') continue
    if (!effectiveSells(e).includes(item) || countItem(e.storage, item) <= 0 || e.staff.length === 0) continue
    const d = distanceToEntity(e, v.x, v.z)
    if (d < bd) { bd = d; best = e }
  }
  return best
}

/** Somewhere to rest: the nearest bench, lamp or decoration near the square, else the square itself. */
function restGoals(s: GameState, v: VisitorEntity): number[] {
  const sq = townSquare(s)
  if (!sq) return []
  const cx = sq.x + sq.w / 2
  const cz = sq.z + sq.d / 2
  let best: BuildingEntity | null = null
  let bd = Infinity
  for (const e of Object.values(s.entities)) {
    if (e.kind !== 'building' || !(e.type === 'bench' || e.type === 'lamp' || e.type === 'decor')) continue
    if (distanceToEntity(e, cx, cz) > TUNING.visitorRestRadius) continue
    const d = distanceToEntity(e, v.x, v.z)
    if (d < bd) { bd = d; best = e }
  }
  return best ? approachTiles(s, best.x, best.z, best.w, best.d) : squareTiles(s)
}

/** Pick what to do next for the visitor's current step. Advances the step when it has nothing left. */
function plan(s: GameState, v: VisitorEntity): VisitorTask | null {
  for (let guard = 0; guard < 8; guard++) {
    if (v.step === 'toSquare') {
      const goals = squareTiles(s)
      if (goals.includes(tileOf(s, v)) || !goals.length) { v.step = 'shop'; continue }
      const t = walk(s, v, goals)
      if (t) return t
      v.step = 'shop'
      continue
    }
    if (v.step === 'shop') {
      const item = nextWant(v)
      if (!item) { v.step = 'rest'; continue }
      const stall = stallFor(s, v, item)
      const t = stall ? walk(s, v, approachTiles(s, stall.x, stall.z, stall.w, stall.d)) : null
      if (t) return t
      v.missed.push(item)
      continue
    }
    if (v.step === 'rest') {
      const t = walk(s, v, restGoals(s, v))
      // Already there (or nowhere to go): rest where they stand.
      return t && t.t === 'walk' && t.path.length ? t : { t: 'wait', ticks: TUNING.visitorRestTicks }
    }
    // leave
    const exit = exitTile(s, v.gateway)
    if (exit === null || exit === tileOf(s, v)) return null
    return walk(s, v, [exit])
  }
  return null
}

function moodOf(v: VisitorEntity): VisitorMood {
  if (!v.wants.length) return 'sightseer'
  if (v.bought.length === v.wants.length) return 'happy'
  return v.bought.length ? 'ok' : 'sad'
}

function depart(s: GameState, v: VisitorEntity, ctx: SimContext): void {
  delete s.entities[v.id]
  if (v.bought.length) {
    stat(s, 'visitorsServed')
    s.visitors.servedToday++
  }
  for (const item of v.missed) stat(s, `missed:${item}`)
  ctx.emit({ type: 'visitorLeft', id: v.id, mood: moodOf(v), missed: [...v.missed] })
}

function stepWalk(s: GameState, v: VisitorEntity, w: Extract<VisitorTask, { t: 'walk' }>): 'walking' | 'arrived' | 'blocked' {
  if (w.nav !== s.navVersion) {
    const path = findPath(s, Math.floor(v.x), Math.floor(v.z), w.goals)
    if (!path) return 'blocked'
    w.path = path
    w.step = 0
    w.nav = s.navVersion
  }
  let budget = (TUNING.visitorSpeed * tileSpeed(s, Math.floor(v.x), Math.floor(v.z))) / TICK_HZ
  while (budget > 0 && w.step < w.path.length) {
    const i = w.path[w.step] as number
    const tx = (i % s.map.w) + 0.5
    const tz = Math.floor(i / s.map.w) + 0.5
    const dx = tx - v.x
    const dz = tz - v.z
    const d = Math.hypot(dx, dz)
    if (d > 1e-6) v.facing = Math.atan2(dx, dz)
    if (d <= budget) {
      v.x = tx
      v.z = tz
      budget -= d
      w.step++
    } else {
      v.x += (dx / d) * budget
      v.z += (dz / d) * budget
      budget = 0
    }
  }
  v.moving = w.step < w.path.length
  return w.step >= w.path.length ? 'arrived' : 'walking'
}

/** What a visitor does at the end of a walk in their current step. */
function arrive(s: GameState, v: VisitorEntity): VisitorTask | null {
  if (v.step === 'shop') return { t: 'act', ticks: TUNING.workerActionTicks, stallId: null }
  if (v.step === 'rest') return { t: 'wait', ticks: TUNING.visitorRestTicks }
  if (v.step === 'leave') return null // at the gateway
  return plan(s, v)
}

function tickVisitor(s: GameState, v: VisitorEntity, ctx: SimContext, open: boolean): void {
  if (v.acting > 0) v.acting--
  const tooLong = s.tick - v.arrived > (TUNING.visitorMaxStayHours / 24) * TUNING.dayTicks
  if (tooLong) return depart(s, v, ctx)
  // Closing time: everyone still shopping or resting heads out.
  if (!open && v.step !== 'leave') { v.step = 'leave'; v.task = null }
  if (!v.task) {
    v.task = plan(s, v)
    if (!v.task) {
      if (v.step === 'leave') return depart(s, v, ctx)
      return
    }
  }
  const t = v.task
  if (t.t === 'walk') {
    const r = stepWalk(s, v, t)
    if (r === 'walking') return
    v.moving = false
    if (r === 'blocked') {
      // Can't get there any more: give up on this item, this rest, or (leaving) just go.
      if (v.step === 'shop') { const item = nextWant(v); if (item) v.missed.push(item) }
      else if (v.step === 'rest') v.step = 'leave'
      else if (v.step === 'leave') return depart(s, v, ctx)
      v.task = null
      return
    }
    v.task = arrive(s, v)
    if (!v.task && v.step === 'leave') return depart(s, v, ctx)
    return
  }
  if (t.t === 'act') {
    v.acting = 2
    if (--t.ticks > 0) return
    const item = nextWant(v)
    if (item) {
      const stall = stallFor(s, v, item)
      const near = !!stall && distanceToEntity(stall, v.x, v.z) <= TUNING.interactReach + 0.5
      // The keeper must be at the stall to sell (visitors spec); wait a little for them to come back.
      if (near && staffOnDuty(s, stall).length === 0 && (t.waited ?? 0) < TUNING.visitorPatienceTicks) {
        t.waited = (t.waited ?? 0) + TUNING.workerActionTicks
        t.ticks = TUNING.workerActionTicks
        return
      }
      if (near && staffOnDuty(s, stall).length > 0 && sellToVisitor(s, stall, item, v.id, ctx) > 0) v.bought.push(item)
      else v.missed.push(item)
    }
    v.task = null
    return
  }
  // wait (resting)
  if (--t.ticks > 0) return
  v.step = 'leave'
  v.task = null
}

// System 75: arrivals once a second, then every visitor's step.
system(75, (s, ctx) => {
  if (s.tick % TICK_HZ === 0) arrivals(s, ctx)
  const open = visitingHours(s)
  for (const v of visitors(s)) tickVisitor(s, v, ctx, open)
})

/** For the hint card and tests: what a visitor is doing. */
export function visitorStatus(v: VisitorEntity): string {
  if (v.step === 'leave') return 'Heading home'
  if (v.step === 'rest') return 'Taking a rest'
  const item = nextWant(v)
  return item ? `Looking for ${item}` : 'Sightseeing'
}

