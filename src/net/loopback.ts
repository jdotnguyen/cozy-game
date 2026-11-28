// An in-memory Transport pair for tests: what one end sends, the other receives, in order, after
// an optional delay (online-coop design, Decision 3).
import type { RoomEndpoint, Transport, Wire } from './transport'

export interface LoopbackOptions {
  /** One-way delay in ms (0 = next macrotask). */
  delayMs?: number
}

export interface LoopbackEnd extends Transport {
  /** Simulate the network going silent: nothing more is delivered either way, and no close is seen. */
  cut(): void
  /** Messages sent from this end so far. */
  readonly sent: Wire[]
}

export function createLoopbackPair(opts: LoopbackOptions = {}): [LoopbackEnd, LoopbackEnd] {
  const delay = opts.delayMs ?? 0
  let open = true
  let silent = false
  const make = (): LoopbackEnd & { deliver(d: Wire): void; closed(): void } => {
    let onMsg: ((d: Wire) => void) | null = null
    let onClose: (() => void) | null = null
    const queue: Wire[] = []
    const end = {
      sent: [] as Wire[],
      get open() {
        return open
      },
      send(d: Wire) {
        if (!open || silent) return
        end.sent.push(d)
        setTimeout(() => other(end).deliver(d), delay)
      },
      onMessage(fn: (d: Wire) => void) {
        onMsg = fn
        for (const d of queue.splice(0)) fn(d)
      },
      onClose(fn: () => void) {
        onClose = fn
      },
      close() {
        if (!open) return
        open = false
        setTimeout(() => {
          a.closed()
          b.closed()
        }, delay)
      },
      cut() {
        silent = true
      },
      deliver(d: Wire) {
        if (silent) return
        if (onMsg) onMsg(d)
        else queue.push(d)
      },
      closed() {
        const fn = onClose
        onClose = null
        fn?.()
      },
    }
    return end
  }
  const a = make()
  const b = make()
  const other = (e: unknown) => (e === a ? b : a)
  return [a, b]
}

/** A room that tests connect guests to directly. */
export function createLoopbackRoom(code = 'KTRBWE', opts: LoopbackOptions = {}) {
  let onConn: ((t: Transport) => void) | null = null
  let closed = false
  const room: RoomEndpoint & { connect(): LoopbackEnd; closed: boolean } = {
    code,
    onConnection(fn) {
      onConn = fn
    },
    close() {
      closed = true
    },
    get closed() {
      return closed
    },
    connect() {
      const [guestEnd, hostEnd] = createLoopbackPair(opts)
      if (closed || !onConn) throw new Error('No town found with that code.')
      onConn(hostEnd)
      return guestEnd
    },
  }
  return room
}
