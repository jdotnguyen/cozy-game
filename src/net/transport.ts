// One connection between a guest and the host (online-coop design, Decision 3). PeerJS provides
// the real one (peerTransport.ts); loopback.ts provides an in-memory one for tests.

/** Text messages are JSON; binary ones are snapshot chunks. */
export type Wire = string | Uint8Array

export interface Transport {
  send(data: Wire): void
  /** One listener; set before messages can arrive. */
  onMessage(fn: (data: Wire) => void): void
  /** Called once, when either side closes or the link drops. */
  onClose(fn: () => void): void
  close(): void
  readonly open: boolean
}

/** The host's open room: guests' connections arrive here. */
export interface RoomEndpoint {
  code: string
  onConnection(fn: (t: Transport) => void): void
  close(): void
}

/** The messages players see when connecting fails (online-coop spec, Clear join failures). */
export const NET_TEXT = {
  notFound: 'No town found with that code.',
  full: 'This town is full.',
  version: 'You and the host are on different versions. Both reload the page.',
  noConnect: 'Couldn’t connect. Check your connection, or try another network.',
  brokerDown: 'Couldn’t open a room right now. Try again in a minute.',
  hostClosed: 'The host closed the town',
  removed: 'The host removed you from the town',
  badCode: 'Room codes are 6 letters.',
} as const

export class NetError extends Error {}

/** Ping every 2 s; the other side is gone after 10 s of silence, checked 4 times a second (design Decision 4). */
export const PING_MS = 2000
export const SILENCE_MS = 10_000
const CHECK_MS = 250
export const JOIN_TIMEOUT_MS = 15_000

/**
 * Watches one connection for silence. Call `heard()` on every message; `onSilent` fires once if
 * nothing arrives for SILENCE_MS. `ping` is called every PING_MS so the other side hears us.
 */
export function watchLiveness(ping: () => void, onSilent: () => void, now: () => number = () => Date.now()) {
  let last = now()
  let lastPing = now()
  let done = false
  const timer = setInterval(() => {
    if (done) return
    const t = now()
    if (t - last >= SILENCE_MS) {
      done = true
      clearInterval(timer)
      onSilent()
      return
    }
    if (t - lastPing >= PING_MS) {
      lastPing = t
      ping()
    }
  }, CHECK_MS)
  return {
    heard() {
      last = now()
    },
    stop() {
      done = true
      clearInterval(timer)
    },
  }
}
