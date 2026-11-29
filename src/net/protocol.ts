// The co-op wire protocol (online-coop design, Decision 4). Small messages are JSON text; the join
// snapshot follows `welcome` as binary chunks. Everything a guest sends is checked here before the
// host acts on it (online-coop spec, Guests' messages are checked).
import type { Command, CommandType, PlayerId, SimEvent } from '../sim/types'
import type { PlayerColour, RosterEntry } from '../game/session'

export const PROTOCOL_VERSION = 1
export const MAX_MESSAGE_BYTES = 64 * 1024
export const COMMANDS_PER_SECOND = 60

export type RejectReason = 'full' | 'version' | 'removed'

export type GuestMessage =
  | { v: 1; t: 'hello'; build: string; key: string; name: string; character: string }
  | { v: 1; t: 'cmd'; seq: number; cmd: GuestCommand }
  | { v: 1; t: 'ping' }
  | { v: 1; t: 'bye' }

export type HostMessage =
  | { v: 1; t: 'welcome'; playerId: PlayerId; chunks: number }
  /** `p` is the shared patch (see diff.ts); `e` this guest's events; `a` the last command seq applied. */
  | { v: 1; t: 'patch'; p: unknown; e: SimEvent[]; a: number }
  | { v: 1; t: 'roster'; players: RosterEntry[] }
  | { v: 1; t: 'reject'; reason: RejectReason }
  | { v: 1; t: 'kicked' }
  | { v: 1; t: 'closed' }
  | { v: 1; t: 'pong' }

/** A command as a guest sends it: the host fills in the guest's own player id. */
export type GuestCommand = Command extends infer C ? (C extends { playerId: string } ? Omit<C, 'playerId'> : never) : never

// ---------------------------------------------------------------------------------------------
// Command shapes guests may send. Town settings, the host's Notebook setting and admitting players
// are the host's alone, so they are not here (design Decision 4).

type Field = 'string' | 'string?' | 'number' | 'boolean' | 'number[]' | 'string[]'

const GUEST_COMMANDS: { [K in CommandType]?: Record<string, Field> } = {
  setMoveInput: { x: 'number', y: 'number' },
  interact: { targetId: 'string?' },
  selectSlot: { slot: 'number' },
  dropStack: { slot: 'number' },
  placeBlueprint: { building: 'string', x: 'number', z: 'number', rot: 'number' },
  cancelBlueprint: { id: 'string' },
  moveBuilding: { id: 'string', x: 'number', z: 'number', rot: 'number' },
  pickUpBuilding: { id: 'string' },
  paintFloor: { floor: 'string', tiles: 'number[]' },
  buyArea: { area: 'number' },
  storageTransfer: { id: 'string', item: 'string', qty: 'number', dir: 'string' },
  craft: { benchId: 'string', item: 'string' },
  fulfilRequest: { boardId: 'string', requestId: 'number' },
  assignWorker: { residentId: 'string', workplaceId: 'string' },
  removeWorker: { residentId: 'string' },
  setPinned: { residentId: 'string', pinned: 'boolean' },
  setStaffLimit: { workplaceId: 'string', limit: 'number' },
  setStallItems: { stallId: 'string', items: 'string[]' },
  setRecipe: { buildingId: 'string', recipe: 'string' },
  cancelDelivery: { deliveryId: 'string' },
  claimGoal: { goalId: 'string' },
  placeDecoration: { decor: 'string', x: 'number', z: 'number', rot: 'number' },
  plantSaplings: { tiles: 'number[]' },
  travelToSquare: {},
}

export const guestMayUse = (type: string): boolean => Object.hasOwn(GUEST_COMMANDS, type)

/** Strings that name built-in object members: never valid ids or kinds, and unsafe as lookup keys. */
const RESERVED = new Set(Object.getOwnPropertyNames(Object.prototype))
const MAX_STRING = 64
const MAX_LIST = 4096

const okString = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_STRING && !RESERVED.has(v)
const okNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

function okField(kind: Field, v: unknown): boolean {
  switch (kind) {
    case 'string': return okString(v)
    case 'string?': return v === undefined || okString(v)
    case 'number': return okNumber(v)
    case 'boolean': return typeof v === 'boolean'
    case 'number[]': return Array.isArray(v) && v.length <= MAX_LIST && v.every(okNumber)
    case 'string[]': return Array.isArray(v) && v.length <= MAX_LIST && v.every(okString)
  }
}

/** A guest command rebuilt from only its known fields, or null if it isn't one guests may send. */
export function checkGuestCommand(raw: unknown): GuestCommand | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.type !== 'string' || !guestMayUse(r.type)) return null
  const shape = GUEST_COMMANDS[r.type as CommandType]!
  const out: Record<string, unknown> = { type: r.type }
  for (const [field, kind] of Object.entries(shape)) {
    if (!okField(kind, r[field])) return null
    if (r[field] !== undefined) out[field] = r[field]
  }
  return out as GuestCommand
}

/** Parse and check one text message from a guest. Anything unexpected is dropped (null). */
export function parseGuestMessage(text: unknown): GuestMessage | null {
  if (typeof text !== 'string' || text.length > MAX_MESSAGE_BYTES) return null
  let m: unknown
  try {
    m = JSON.parse(text)
  } catch {
    return null
  }
  if (!m || typeof m !== 'object') return null
  const r = m as Record<string, unknown>
  if (r.v !== PROTOCOL_VERSION) return null
  switch (r.t) {
    case 'hello':
      if (typeof r.build !== 'string' || r.build.length > 64) return null
      if (typeof r.key !== 'string' || r.key.length < 8 || r.key.length > 64) return null
      if (typeof r.name !== 'string' || r.name.length > 64) return null
      if (!okString(r.character)) return null
      return { v: 1, t: 'hello', build: r.build, key: r.key, name: r.name, character: r.character }
    case 'cmd': {
      if (!okNumber(r.seq)) return null
      const cmd = checkGuestCommand(r.cmd)
      return cmd ? { v: 1, t: 'cmd', seq: r.seq, cmd } : null
    }
    case 'ping':
      return { v: 1, t: 'ping' }
    case 'bye':
      return { v: 1, t: 'bye' }
    default:
      return null
  }
}

/** Parse a text message from the host. The host is trusted, but a broken message is still dropped. */
export function parseHostMessage(text: unknown): HostMessage | null {
  if (typeof text !== 'string') return null
  try {
    const m = JSON.parse(text) as HostMessage
    return m && typeof m === 'object' && m.v === PROTOCOL_VERSION && typeof m.t === 'string' ? m : null
  } catch {
    return null
  }
}

export const encode = (m: HostMessage | GuestMessage): string => JSON.stringify(m)

// ---------------------------------------------------------------------------------------------

/** A token bucket: at most `rate` per second on average, with bursts up to `rate`. */
export function createRateLimit(rate = COMMANDS_PER_SECOND) {
  let tokens = rate
  let last: number | null = null
  return {
    /** True if one more is allowed at time `now` (ms). */
    take(now: number): boolean {
      if (last !== null) tokens = Math.min(rate, tokens + ((now - last) / 1000) * rate)
      last = now
      if (tokens < 1) return false
      tokens -= 1
      return true
    },
  }
}

/** Player colours in join order: the host is sun, then sky, coral and green (player-presence spec). */
export const PLAYER_COLOURS: readonly PlayerColour[] = ['reward', 'info', 'danger', 'go']
