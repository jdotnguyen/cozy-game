// Hosting a room: the host's game stays the only simulation; guests are admitted, their commands
// relayed as their own player, and the town sent to them as a snapshot then patches
// (online-coop spec; design Decisions 1, 2, 4 and 6).
import type { NetLink, RosterEntry, Session } from '../game/session'
import type { PlayerId, SimEvent } from '../sim/types'
import { createDiffer } from './diff'
import { createRateLimit, encode, parseGuestMessage, PLAYER_COLOURS, type HostMessage } from './protocol'
import { encodeSnapshot, snapshotText } from './snapshot'
import { watchLiveness, type RoomEndpoint, type Transport } from './transport'

export const MAX_GUESTS = 3
/** A patch every this many ticks: 10 a second at 20 Hz. */
export const PATCH_EVERY = 2

interface Guest {
  t: Transport
  key: string
  name: string
  playerId: PlayerId | null
  /** Waiting for the next patch boundary to take its snapshot. */
  wantsSnapshot: boolean
  /** Patches held back while its snapshot is still being compressed and sent. */
  held: string[] | null
  ack: number
  rate: ReturnType<typeof createRateLimit>
  live: ReturnType<typeof watchLiveness>
  gone: boolean
}

export interface HostLink extends NetLink {
  role: 'host'
  code: string
  /** Guests waiting to be admitted or connected. */
  readonly guests: number
}

export interface HostOptions {
  build: string
  now?: () => number
}

/** Events a guest should get: their own personal events, and every town event. */
export function eventsFor(events: SimEvent[], playerId: PlayerId): SimEvent[] {
  return events.filter((e) => {
    if (e.type === 'playerJoined' || e.type === 'playerLeft') return true
    return !('playerId' in e) || e.playerId === null || e.playerId === playerId
  })
}

export function startHosting(session: Session, room: RoomEndpoint, opts: HostOptions): HostLink {
  const now = opts.now ?? (() => Date.now())
  const sim = session.sim
  const guests = new Set<Guest>()
  /** Device keys the host removed: they may come back only with a new code. */
  const removed = new Set<string>()
  const listeners = new Set<() => void>()
  let colours = new Map<PlayerId, (typeof PLAYER_COLOURS)[number]>()
  let roster: RosterEntry[] = []
  const differ = createDiffer(session.state())
  let updates = 0
  let pendingEvents: SimEvent[] = []
  let closed = false

  const send = (g: Guest, m: HostMessage) => g.t.send(encode(m))
  const admitted = () => [...guests].filter((g) => g.playerId && !g.gone)

  function refreshRoster() {
    const s = session.state()
    const host = s.players[session.playerId]
    const next: RosterEntry[] = [{ id: session.playerId, name: host?.name ?? 'Mayor', colour: 'reward' }]
    const used = new Set(['reward'])
    const nextColours = new Map<PlayerId, (typeof PLAYER_COLOURS)[number]>()
    for (const g of admitted()) {
      const id = g.playerId!
      // Keep a guest's colour while they stay; newcomers take the first free one in order.
      let c = colours.get(id)
      if (!c || used.has(c)) c = PLAYER_COLOURS.find((k) => !used.has(k))!
      used.add(c)
      nextColours.set(id, c)
      next.push({ id, name: s.players[id]?.name ?? g.name, colour: c })
    }
    colours = nextColours
    const changed = JSON.stringify(next) !== JSON.stringify(roster)
    roster = next
    if (!changed) return
    for (const g of admitted()) if (!g.held) send(g, { v: 1, t: 'roster', players: roster })
    for (const l of listeners) l()
  }

  function drop(g: Guest, opts2: { leave: boolean; message?: HostMessage }) {
    if (g.gone) return
    g.gone = true
    g.live.stop()
    if (opts2.message) send(g, opts2.message)
    guests.delete(g)
    if (g.playerId && opts2.leave && session.state().players[g.playerId] && !session.state().players[g.playerId]!.away) {
      sim.submit({ type: 'playerLeave', playerId: session.playerId, guestId: g.playerId })
    }
    // The last guest leaving can re-pause a host whose menu is open: apply the leave now, not on resume.
    refreshRoster()
    if (session.runner.paused) sim.flush()
    // Let the goodbye message go out before the link closes.
    setTimeout(() => g.t.close(), opts2.message ? 200 : 0)
  }

  function onHello(g: Guest, m: Extract<ReturnType<typeof parseGuestMessage>, { t: 'hello' }>) {
    if (m.build !== opts.build) return drop(g, { leave: false, message: { v: 1, t: 'reject', reason: 'version' } })
    if (removed.has(m.key)) return drop(g, { leave: false, message: { v: 1, t: 'reject', reason: 'removed' } })
    // The same device again (a reload, a second tab): the newer connection replaces the older one.
    for (const other of guests) if (other !== g && other.key === m.key) drop(other, { leave: false, message: { v: 1, t: 'closed' } })
    const inTown = [...guests].filter((o) => o !== g && o.key)
    if (inTown.length >= MAX_GUESTS) return drop(g, { leave: false, message: { v: 1, t: 'reject', reason: 'full' } })
    g.key = m.key
    g.name = m.name
    const existing = Object.values(session.state().players).find((p) => p.key === m.key)
    if (!existing || existing.away) sim.submit({ type: 'playerJoin', playerId: session.playerId, name: m.name, character: m.character, key: m.key })
    g.wantsSnapshot = true
    // A paused host (alone until now) still lets the guest in straight away.
    if (session.runner.paused) sim.flush()
  }

  function onConnection(t: Transport) {
    if (closed) {
      t.close()
      return
    }
    const g: Guest = {
      t, key: '', name: '', playerId: null, wantsSnapshot: false, held: null, ack: 0,
      rate: createRateLimit(), live: watchLiveness(() => send(g, { v: 1, t: 'pong' }), () => drop(g, { leave: true }), now), gone: false,
    }
    guests.add(g)
    t.onClose(() => drop(g, { leave: true }))
    t.onMessage((data) => {
      if (g.gone) return
      g.live.heard()
      const m = parseGuestMessage(data)
      if (!m) return
      switch (m.t) {
        case 'hello':
          if (!g.key) onHello(g, m)
          return
        case 'cmd':
          if (!g.playerId || !g.rate.take(now())) return
          // Always as the guest's own player, whatever the message says (online-coop spec).
          sim.submit({ ...m.cmd, playerId: g.playerId } as never)
          g.ack = m.seq
          return
        case 'ping':
          return
        case 'bye':
          drop(g, { leave: true })
          return
      }
    })
  }

  /** After each tick (or flush): patches at the cadence, and snapshots for guests just let in. */
  function onUpdate() {
    if (closed) return
    updates++
    const joining = [...guests].filter((g) => g.wantsSnapshot && !g.gone)
    const sending = admitted()
    if (!sending.length && !joining.length) {
      // Nobody to send to: no diffing at all while the host is alone in the room.
      pendingEvents = []
      return
    }
    if (updates % PATCH_EVERY !== 0 && !joining.length) return
    const s = session.state()
    const events = pendingEvents
    pendingEvents = []
    if (!sending.length) {
      differ.reset(s)
    } else {
      const patch = differ.patch(s)
      for (const g of sending) {
        const text = `{"v":1,"t":"patch","p":${patch},"e":${JSON.stringify(eventsFor(events, g.playerId!))},"a":${g.ack}}`
        if (g.held) g.held.push(text)
        else g.t.send(text)
      }
    }
    // The differ's text now matches the state exactly, so a snapshot taken now + later patches = the town.
    for (const g of joining) {
      const p = Object.values(s.players).find((pl) => pl.key === g.key && !pl.away)
      if (!p) continue // the join applies on the next tick
      g.wantsSnapshot = false
      g.playerId = p.id
      g.held = []
      const text = snapshotText(s)
      void encodeSnapshot(text).then((chunks) => {
        if (g.gone) return
        send(g, { v: 1, t: 'welcome', playerId: p.id, chunks: chunks.length })
        for (const c of chunks) g.t.send(c)
        const held = g.held ?? []
        g.held = null
        send(g, { v: 1, t: 'roster', players: roster })
        for (const h of held) g.t.send(h)
      })
    }
    if (joining.length) refreshRoster()
  }

  const offSim = sim.subscribe(onUpdate)
  const offEvents = session.onEvents((events) => {
    pendingEvents.push(...events)
    // A rename of the host shows on guests' tags.
    if (events.some((e) => e.type === 'playerJoined' || e.type === 'playerLeft')) refreshRoster()
  })
  room.onConnection(onConnection)

  // The host's tab in the background: browsers stop animation frames, so keep the town running
  // from a worker's timer while hidden (otherwise everyone's game would freeze).
  const offBackground = keepTickingWhenHidden(session)
  const onPageHide = () => link.close()
  if (typeof window !== 'undefined') window.addEventListener('pagehide', onPageHide)

  refreshRoster()

  const link: HostLink = {
    role: 'host',
    code: room.code,
    get guests() {
      return admitted().length
    },
    roster: () => roster,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    removeGuest(playerId) {
      const g = admitted().find((x) => x.playerId === playerId)
      if (!g) return
      removed.add(g.key)
      drop(g, { leave: true, message: { v: 1, t: 'kicked' } })
    },
    close() {
      if (closed) return
      for (const g of [...guests]) drop(g, { leave: true, message: { v: 1, t: 'closed' } })
      closed = true
      offSim()
      offEvents()
      offBackground()
      if (typeof window !== 'undefined') window.removeEventListener('pagehide', onPageHide)
      room.close()
      session.setNet(null)
    },
  }
  return link
}

/** Drive the runner from a worker timer while the page is hidden. Returns the cleanup. */
function keepTickingWhenHidden(session: Session): () => void {
  if (typeof document === 'undefined' || typeof Worker === 'undefined') return () => {}
  const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }))
  const worker = new Worker(url)
  let last = performance.now()
  worker.onmessage = () => {
    const t = performance.now()
    const dt = t - last
    last = t
    if (!document.hidden) return
    session.runner.advance(dt)
    session.pumpEvents()
  }
  return () => {
    worker.terminate()
    URL.revokeObjectURL(url)
  }
}
