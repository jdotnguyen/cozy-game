// A guest's game: a copy of the host's town, built from the join snapshot and kept up to date by
// patches, behind the same Session shape the UI and renderers already use (online-coop design,
// Decision 6). The guest's own walking is predicted locally (Decision 7).
import { createSession, type NetLink, type RosterEntry, type Session } from '../game/session'
import { movePlayer } from '../sim/features/movement'
import type { Runner } from '../sim/runner'
import type { Sim } from '../sim/sim'
import { TICK_HZ } from '../sim/tuning'
import type { Command, GameState, Player, PlayerId, SimEvent } from '../sim/types'
import { applyPatch, type Patch } from './diff'
import { PATCH_EVERY } from './host'
import { encode, parseHostMessage, type GuestCommand, type GuestMessage } from './protocol'
import { decodeSnapshot } from './snapshot'
import { JOIN_TIMEOUT_MS, NET_TEXT, NetError, watchLiveness, type Transport } from './transport'

const PATCH_MS = (1000 / TICK_HZ) * PATCH_EVERY
const TICK_MS = 1000 / TICK_HZ
/** Further than this from the host's position and the guest's own character snaps there. */
export const SNAP_TILES = 2
/** While standing still, close this share of the gap to the host's position each frame. */
export const SETTLE = 0.15

export interface GuestHello {
  build: string
  key: string
  name: string
  character: string
}

export interface GuestLink extends NetLink {
  role: 'guest'
  /** Called once when the game ends: with the message to show, or null when the guest chose Leave town. */
  onEnd(fn: (message: string | null) => void): void
}

export interface GuestGame {
  session: Session
  link: GuestLink
}

/** Fields of the guest's own player that their own screen decides (prediction). */
const PREDICTED = ['x', 'z', 'facing', 'moving', 'moveX', 'moveY'] as const

/**
 * Join over a connected transport: say hello, wait for the welcome and the snapshot, then return a
 * running guest session. Rejects with a NetError carrying the spec's message.
 */
export function joinGame(t: Transport, hello: GuestHello, opts: { now?: () => number } = {}): Promise<GuestGame> {
  const now = opts.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()))
  return new Promise<GuestGame>((resolve, reject) => {
    let playerId: PlayerId | null = null
    let expected = 0
    const chunks: Uint8Array[] = []
    const early: string[] = []
    let game: ReturnType<typeof makeGame> | null = null
    let settled = false
    let roster: RosterEntry[] = []
    const send = (m: GuestMessage) => t.send(encode(m))

    const fail = (text: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      live.stop()
      t.close()
      reject(new NetError(text))
    }
    const timer = setTimeout(() => fail(NET_TEXT.noConnect), JOIN_TIMEOUT_MS)
    const live = watchLiveness(() => send({ v: 1, t: 'ping' }), () => (game ? game.end(NET_TEXT.hostClosed) : fail(NET_TEXT.noConnect)))
    t.onClose(() => (game ? game.end(NET_TEXT.hostClosed) : fail(NET_TEXT.noConnect)))

    t.onMessage((data) => {
      live.heard()
      if (typeof data !== 'string') {
        if (!playerId || game) return
        chunks.push(data)
        if (chunks.length === expected) {
          void decodeSnapshot(chunks).then((state) => {
            if (settled) return
            game = makeGame(state, playerId!, t, now, live)
            game.setRoster(roster)
            for (const m of early.splice(0)) game.handle(m)
            settled = true
            clearTimeout(timer)
            resolve({ session: game.session, link: game.link })
          }, () => fail(NET_TEXT.noConnect))
        }
        return
      }
      if (game) {
        game.handle(data)
        return
      }
      const m = parseHostMessage(data)
      if (!m) return
      switch (m.t) {
        case 'welcome':
          playerId = m.playerId
          expected = m.chunks
          return
        case 'reject':
          fail(m.reason === 'full' ? NET_TEXT.full : m.reason === 'version' ? NET_TEXT.version : NET_TEXT.removed)
          return
        case 'kicked':
          fail(NET_TEXT.removed)
          return
        case 'closed':
          fail(NET_TEXT.hostClosed)
          return
        case 'roster':
          roster = m.players
          return
        case 'patch':
          // Arrived while the snapshot is still being unpacked: applied right after it.
          if (playerId) early.push(data)
          return
      }
    })
    send({ v: 1, t: 'hello', ...hello })
  })
}

function makeGame(state: GameState, me: PlayerId, t: Transport, now: () => number, live: ReturnType<typeof watchLiveness>) {
  const listeners = new Set<() => void>()
  const netListeners = new Set<() => void>()
  const endListeners: ((m: string | null) => void)[] = []
  let events: SimEvent[] = []
  let roster: RosterEntry[] = []
  let seq = 0
  let lastPatchAt = now()
  let ended = false
  /** The host's latest word on the guest's own player. */
  let server: Player | null = state.players[me] ? { ...state.players[me]! } : null
  let localAcc = 0
  let lastFrame = now()
  const send = (m: GuestMessage) => t.send(encode(m))

  const sim: Sim = {
    submit(cmd: Command) {
      if (ended) return
      const { playerId: _p, ...rest } = cmd
      // Walking starts on this screen at once; the host's position follows (design Decision 7).
      if (cmd.type === 'setMoveInput') {
        const p = state.players[me]
        if (p) {
          p.moveX = Math.max(-1, Math.min(1, cmd.x))
          p.moveY = Math.max(-1, Math.min(1, cmd.y))
        }
      }
      send({ v: 1, t: 'cmd', seq: ++seq, cmd: rest as GuestCommand })
    },
    tick() {},
    flush() {},
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    drainEvents() {
      const out = events
      events = []
      return out
    },
  }

  /** Predict the guest's own walking at the sim's tick rate, and settle toward the host's position. */
  function predict(dtMs: number) {
    const p = state.players[me]
    if (!p || !server) return
    localAcc += dtMs
    let n = 0
    while (localAcc >= TICK_MS && n++ < 10) {
      localAcc -= TICK_MS
      movePlayer(state, p)
    }
    if (localAcc >= TICK_MS) localAcc = 0
    const gap = Math.hypot(server.x - p.x, server.z - p.z)
    if (gap > SNAP_TILES) {
      p.x = server.x
      p.z = server.z
    } else if (p.moveX === 0 && p.moveY === 0 && !p.moving) {
      p.x += (server.x - p.x) * SETTLE
      p.z += (server.z - p.z) * SETTLE
    }
  }

  const runner: Runner = {
    get paused() {
      return false
    },
    set paused(_v: boolean) {
      // A guest's menu never pauses the host's town (online-coop spec).
    },
    get ticksRun() {
      return state.tick
    },
    advance(dtMs: number) {
      const t2 = now()
      predict(Math.max(0, t2 - lastFrame) || dtMs)
      lastFrame = t2
      // Others are shown between the last two patches.
      return Math.min(1, (t2 - lastPatchAt) / PATCH_MS)
    },
  }

  function onPatch(p: Patch, ev: SimEvent[]) {
    const mine = state.players[me]
    applyPatch(state, p)
    const fromHost = state.players[me]
    if (fromHost && mine && fromHost !== mine) {
      server = { ...fromHost }
      const keep: Partial<Player> = {}
      for (const k of PREDICTED) (keep as Record<string, unknown>)[k] = mine[k]
      Object.assign(mine, fromHost, keep)
      state.players[me] = mine
    }
    lastPatchAt = now()
    events.push(...ev)
    for (const l of listeners) l()
  }

  function end(message: string | null) {
    if (ended) return
    ended = true
    live.stop()
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', onPageHide)
    t.close()
    // Take down name tags and arrows in an ordinary render first, then leave the game screen on the
    // next task: unmounting the whole scene while their own React roots are mid-render throws.
    roster = []
    for (const l of netListeners) l()
    setTimeout(() => {
      for (const fn of endListeners.splice(0)) fn(message)
    }, 0)
  }
  const onPageHide = () => {
    send({ v: 1, t: 'bye' })
    end(null)
  }
  if (typeof window !== 'undefined') window.addEventListener('pagehide', onPageHide)

  const link: GuestLink = {
    role: 'guest',
    code: null,
    roster: () => roster,
    subscribe(fn) {
      netListeners.add(fn)
      return () => netListeners.delete(fn)
    },
    close() {
      send({ v: 1, t: 'bye' })
      end(null)
    },
    onEnd(fn) {
      if (ended) fn(null)
      else endListeners.push(fn)
    },
  }

  const session = createSession(state, { sim, runner, playerId: me, mode: 'guest' })
  session.setNet(link)

  return {
    session,
    link,
    end,
    setRoster(r: RosterEntry[]) {
      roster = r
      for (const l of netListeners) l()
    },
    handle(data: string) {
      const m = parseHostMessage(data)
      if (!m || ended) return
      switch (m.t) {
        case 'patch':
          onPatch(m.p as Patch, m.e)
          return
        case 'roster':
          roster = m.players
          for (const l of netListeners) l()
          return
        case 'kicked':
          end(NET_TEXT.removed)
          return
        case 'closed':
          end(NET_TEXT.hostClosed)
          return
        default:
          return
      }
    },
  }
}
