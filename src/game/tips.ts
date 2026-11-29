// First-time tips (tips spec; design.md, Decision 7). A tip is a one-line card shown the first
// time its moment happens on this device; the Guide lists every tip seen. Seen tips, the Show tips
// switch and the towns already welcomed live in localStorage, never in a town save.
import { useSyncExternalStore } from 'react'
import { BUILDINGS } from '../sim/buildings'
import { buyableAreas, landPrice } from '../sim/features/land'
import { visibleGoals } from '../sim/features/notebook'
import { tileInFront } from '../sim/features/trees'
import { TICK_HZ } from '../sim/tuning'
import type { GameState, SimEvent } from '../sim/types'
import { occupantAt } from '../sim/world'
import type { Session } from './session'

export type TipTopic = 'Getting started' | 'Workers & jobs' | 'Businesses' | 'Visitors' | 'Building' | 'Co-op'

/** Guide order. */
export const TIP_TOPICS: readonly TipTopic[] = ['Getting started', 'Workers & jobs', 'Businesses', 'Visitors', 'Building', 'Co-op']

/** Moments that come from the UI rather than the sim. */
export type TipAction = 'buildOpened' | 'manageOpened' | 'jobsOpened' | 'goalTracked' | 'roomOpened' | 'joinedAsGuest'

export type TipTrigger =
  | { kind: 'event'; type: SimEvent['type']; match?: (e: SimEvent, playerId: string) => boolean }
  | { kind: 'action'; action: TipAction }
  /** Checked once a second. */
  | { kind: 'state'; test: (s: GameState, playerId: string) => boolean }

export interface Tip {
  id: string
  topic: TipTopic
  /** One line, 12 words or fewer. */
  text: string
  /** One or two short lines behind the "More" toggle. */
  more: string
  trigger: TipTrigger
}

/** A delivery waiting this long for a courier is worth a tip. */
const COURIER_WAIT_SECS = 30

const facingTree = (s: GameState, playerId: string): boolean => {
  const p = s.players[playerId]
  if (!p) return false
  const [x, z] = tileInFront(p)
  const e = occupantAt(s, x, z)
  return !!e && e.kind === 'tree' && e.stage === 'tree'
}

export const TIPS: readonly Tip[] = [
  {
    id: 'firstGoal', topic: 'Getting started',
    text: 'Your Notebook lists goals to try, in any order.',
    more: 'Click a goal to track it: the town shows you where to do it.\nGoals are optional, and each pays a small reward.',
    trigger: { kind: 'state', test: (s) => !s.settings.notebookHidden && visibleGoals(s).length > 0 },
  },
  {
    id: 'facingTree', topic: 'Getting started',
    text: 'Face a tree and press E to chop it.',
    more: 'Walk up to a tree until you face it, then tap E a few times.\nFelled trees leave logs to pick up, and grow back later.',
    trigger: { kind: 'state', test: facingTree },
  },
  {
    id: 'firstLogs', topic: 'Getting started',
    text: 'Logs in your backpack build things and feed the sawmill.',
    more: 'Carry them to a blueprint or a sawmill and press E.\nA sawmill turns logs into planks.',
    trigger: { kind: 'event', type: 'pickup', match: (e) => e.type === 'pickup' && e.item === 'log' },
  },
  {
    id: 'firstTier', topic: 'Getting started',
    text: 'A town bar reached a new tier: something is unlocked.',
    more: 'Open the Town panel (T) to see the six bars and what each tier gives.\nTiers bring coins, buildings and new abilities.',
    trigger: { kind: 'event', type: 'tierReached' },
  },
  {
    id: 'firstLevelUp', topic: 'Getting started',
    text: 'Your town levelled up, and the mayor earned a gift.',
    more: 'The level rises as the six town bars grow.\nOpen the Town panel (T) to see how far you are.',
    trigger: { kind: 'event', type: 'levelUp' },
  },
  {
    id: 'firstTracked', topic: 'Getting started',
    text: 'A tracked goal is marked in the world with an arrow.',
    more: 'Click the goal again to stop tracking it.\nTracking is just for you, and finishing the goal clears it.',
    trigger: { kind: 'action', action: 'goalTracked' },
  },
  {
    id: 'firstHire', topic: 'Workers & jobs',
    text: 'Residents take jobs where work piles up.',
    more: 'Press J to open the jobs board and see who works where.\nYou can also set how many workers each place may have.',
    trigger: { kind: 'event', type: 'hired' },
  },
  {
    id: 'manageOpened', topic: 'Workers & jobs',
    text: 'Manage sets staff limits and shows how a workplace is doing.',
    more: 'Press F beside a workplace, or click it, to open Manage.\nLower the staff limit and spare residents look for work elsewhere.',
    trigger: { kind: 'action', action: 'manageOpened' },
  },
  {
    id: 'jobsOpened', topic: 'Workers & jobs',
    text: 'The jobs board shows every vacancy and who fills it.',
    more: 'Pin a resident to a workplace and they stay there each morning.\nOtherwise residents move to where work is needed.',
    trigger: { kind: 'action', action: 'jobsOpened' },
  },
  {
    id: 'courierWaiting', topic: 'Workers & jobs',
    text: 'A delivery is waiting for a courier.',
    more: 'A courier post gives the town people who carry goods around.\nWithout one, workers carry their own goods after a short wait.',
    trigger: {
      kind: 'state',
      test: (s) => s.deliveries.some((d) => !d.claim && s.tick - d.posted > COURIER_WAIT_SECS * TICK_HZ),
    },
  },
  {
    id: 'firstSale', topic: 'Businesses',
    text: 'Your first sale: a market stall turns goods into coins.',
    more: 'Stock the stall with items, and its keeper sells them to visitors.\nCoins pay for buildings, land and decorations.',
    trigger: { kind: 'state', test: (s) => Object.entries(s.notebook.stats).some(([k, v]) => k.startsWith('sold:') && v > 0) },
  },
  {
    id: 'firstRecipeWorkplace', topic: 'Businesses',
    text: 'Fields, bakeries and workshops make goods from what couriers bring.',
    more: 'Open Manage to choose what it makes, and give it staff.\nBread and other goods can be stocked at a market stall.',
    trigger: {
      kind: 'state',
      test: (s) => Object.values(s.entities).some((e) => e.kind === 'building' && !!BUILDINGS[e.type].recipes),
    },
  },
  {
    id: 'firstVisitor', topic: 'Visitors',
    text: 'A visitor arrived, and may buy from your stalls.',
    more: 'Visitors walk in from a road, shuttle stop or train station.\nKeep stalls stocked with what they ask for, and they leave happy.',
    trigger: { kind: 'event', type: 'visitorArrived' },
  },
  {
    id: 'firstSadVisitor', topic: 'Visitors',
    text: 'A visitor left sad: what they wanted was not for sale.',
    more: 'Visitors shop for bread, apple pie, birdhouses, lanterns and flower pots.\nKeep a bakery busy and a stall with a keeper stocked with them.',
    trigger: { kind: 'event', type: 'visitorLeft', match: (e) => e.type === 'visitorLeft' && e.mood === 'sad' },
  },
  {
    id: 'landAffordable', topic: 'Businesses',
    text: 'You can afford more land now.',
    more: 'Open Build, pick the land tool, then click a bordering area.\nNew land means room for more buildings and trees.',
    trigger: { kind: 'state', test: (s) => s.coins >= landPrice(s) && buyableAreas(s).length > 0 },
  },
  {
    id: 'firstBlueprint', topic: 'Building',
    text: 'A blueprint needs its materials delivered before it builds.',
    more: 'Carry the items over and press E, or let couriers bring them.\nIt builds itself once everything has arrived.',
    trigger: { kind: 'state', test: (s) => Object.values(s.entities).some((e) => e.kind === 'blueprint') },
  },
  {
    id: 'buildOpened', topic: 'Building',
    text: 'Click to place, R to rotate, B or Esc to close.',
    more: 'Pick a building from the menu, then click a free tile.\nWASD pans the view while you build.',
    trigger: { kind: 'action', action: 'buildOpened' },
  },
  {
    id: 'roomOpened', topic: 'Co-op',
    text: 'Share the room code: friends join from the title screen.',
    more: 'They choose Join a friend and type the code.\nShare it only with friends: players can see each other’s IP address.',
    trigger: { kind: 'action', action: 'roomOpened' },
  },
  {
    id: 'firstGuest', topic: 'Co-op',
    text: 'Friends share your coins and Notebook, but keep their own backpacks.',
    more: 'Everyone can build and spend from the town’s coins.\nOnly you can change This town settings.',
    trigger: { kind: 'event', type: 'playerJoined', match: (e, playerId) => e.type === 'playerJoined' && e.playerId !== playerId },
  },
  {
    id: 'joinedAsGuest', topic: 'Co-op',
    text: 'This town saves on the host’s device, not yours.',
    more: 'Come back from this device and you keep your backpack.\nThe host can change the town’s settings.',
    trigger: { kind: 'action', action: 'joinedAsGuest' },
  },
]

// ---------------------------------------------------------------------------------------------
// Device store

interface Stored {
  seen: string[]
  show: boolean
  /** Town ids that have had their welcome card. */
  welcomed: string[]
}

/** The slice of Storage used here, so tests can pass an in-memory one. */
export interface TipStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const KEY = 'cozy-town:tips'

let storage: TipStorage | null = typeof localStorage !== 'undefined' ? localStorage : null

function load(): Stored {
  const fresh: Stored = { seen: [], show: true, welcomed: [] }
  try {
    const raw = storage?.getItem(KEY)
    if (!raw) return fresh
    const p = JSON.parse(raw) as Partial<Stored>
    return {
      seen: Array.isArray(p.seen) ? p.seen.filter((x): x is string => typeof x === 'string') : [],
      show: p.show !== false,
      welcomed: Array.isArray(p.welcomed) ? p.welcomed.filter((x): x is string => typeof x === 'string') : [],
    }
  } catch {
    return fresh
  }
}

let data: Stored = load()
/** Tips waiting their turn (trigger order), and the one showing. */
let queue: string[] = []
let currentId: string | null = null
const listeners = new Set<() => void>()

export interface TipsSnapshot {
  show: boolean
  current: Tip | null
  /** Tips seen on this device. */
  seenCount: number
}

const tipById = (id: string): Tip | null => TIPS.find((t) => t.id === id) ?? null

function makeSnapshot(): TipsSnapshot {
  return { show: data.show, current: currentId ? tipById(currentId) : null, seenCount: data.seen.length }
}

let snap = makeSnapshot()

function changed(): void {
  snap = makeSnapshot()
  for (const l of listeners) l()
}

function save(): void {
  try {
    storage?.setItem(KEY, JSON.stringify(data))
  } catch {
    // storage unavailable: keep in memory only
  }
}

/** Point the store at other storage (or none) and reload it; clears the queue. For tests. */
export function useTipStorage(next: TipStorage | null): void {
  storage = next
  data = load()
  queue = []
  currentId = null
  changed()
}

export function getTips(): TipsSnapshot {
  return snap
}

export function useTips(): TipsSnapshot {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    () => snap,
  )
}

export function tipsShown(): boolean {
  return data.show
}

export function setShowTips(show: boolean): void {
  data = { ...data, show }
  save()
  if (!show) {
    queue = []
    currentId = null
  }
  changed()
}

/** The card on screen, or null. */
export function currentTip(): Tip | null {
  return snap.current
}

/** "Got it": close the card; the next waiting tip, if any, takes its place. */
export function dismissTip(): void {
  currentId = queue.shift() ?? null
  changed()
}

/** Forget every seen tip and welcomed town. Returns how many tips were reset. */
export function resetTips(): number {
  const n = data.seen.length
  data = { ...data, seen: [], welcomed: [] }
  save()
  changed()
  return n
}

export function isWelcomed(townId: string): boolean {
  return data.welcomed.includes(townId)
}

export function markWelcomed(townId: string): void {
  if (data.welcomed.includes(townId)) return
  data = { ...data, welcomed: [...data.welcomed, townId] }
  save()
  changed()
}

export function hasSeenTip(id: string): boolean {
  return data.seen.includes(id)
}

/** Seen tips for the Guide, by topic in Guide order; unseen tips hidden and empty topics omitted. */
export function seenTipsByTopic(): { topic: TipTopic; tips: Tip[] }[] {
  const seen = new Set(data.seen)
  return TIP_TOPICS.map((topic) => ({ topic, tips: TIPS.filter((t) => t.topic === topic && seen.has(t.id)) })).filter((g) => g.tips.length > 0)
}

/** Subscribe to the store (the hook's plumbing, usable outside React). */
export function subscribeTips(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// ---------------------------------------------------------------------------------------------
// Triggering

/** A tip's moment has happened: record it for the Guide and, with tips on, queue its card. */
export function fireTip(id: string): void {
  if (data.seen.includes(id) || !tipById(id)) return
  data = { ...data, seen: [...data.seen, id] }
  save()
  if (data.show) {
    if (currentId === null) currentId = id
    else queue.push(id)
  }
  changed()
}

/** Fire tips whose trigger is one of these sim events. */
/**
 * Events that are a player's own action (a pickup, a craft) count only for that player; town
 * moments count for everyone (tips spec, Tips follow the local player). Join and leave events
 * name the player they are about, not who acted.
 */
function forPlayer(e: SimEvent, playerId: string): boolean {
  if (e.type === 'playerJoined' || e.type === 'playerLeft') return true
  return !('playerId' in e) || e.playerId === null || e.playerId === playerId
}

export function tipEvents(events: SimEvent[], playerId: string): void {
  for (const e of events) {
    if (!forPlayer(e, playerId)) continue
    for (const t of TIPS) {
      if (t.trigger.kind === 'event' && t.trigger.type === e.type && (!t.trigger.match || t.trigger.match(e, playerId))) fireTip(t.id)
    }
  }
}

/** Run the state predicates (attachTips does this once a second). */
export function checkTips(s: GameState, playerId: string): void {
  for (const t of TIPS) {
    if (t.trigger.kind === 'state' && !data.seen.includes(t.id) && t.trigger.test(s, playerId)) fireTip(t.id)
  }
}

/** A UI moment happened (build mode opened, Manage opened, jobs board opened, goal tracked). */
export function tipAction(_session: Session, action: TipAction): void {
  for (const t of TIPS) if (t.trigger.kind === 'action' && t.trigger.action === action) fireTip(t.id)
}

/** Listen for tip moments in one session. Returns the cleanup. */
export function attachTips(session: Session): () => void {
  const off = session.onEvents((events) => tipEvents(events, session.playerId))
  const timer = setInterval(() => checkTips(session.state(), session.playerId), 1000)
  return () => {
    off()
    clearInterval(timer)
    queue = []
    currentId = null
    changed()
  }
}
