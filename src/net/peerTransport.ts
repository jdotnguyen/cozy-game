// The real Transport: a WebRTC data channel set up through the public PeerJS broker (online-coop
// design, Decision 3). PeerJS is loaded only when the player opens a room or joins one, so solo
// play never touches the network (online-coop spec, Offline until invited).
import type { DataConnection, Peer as PeerType } from 'peerjs'
import { newRoomCode, peerIdFor } from './roomCode'
import { JOIN_TIMEOUT_MS, NET_TEXT, NetError, type RoomEndpoint, type Transport, type Wire } from './transport'

const CONNECTION = { reliable: true, serialization: 'raw' } as const
const OPEN_ROOM_TRIES = 5

async function loadPeer(): Promise<typeof PeerType> {
  const mod = await import('peerjs')
  return mod.Peer
}

function wrap(conn: DataConnection, onGone?: () => void): Transport {
  let open = conn.open
  let onClose: (() => void) | null = null
  let onMsg: ((d: Wire) => void) | null = null
  const queue: Wire[] = []
  const closed = () => {
    if (!open && !onClose) return
    open = false
    const fn = onClose
    onClose = null
    fn?.()
    onGone?.()
  }
  conn.on('open', () => { open = true })
  conn.on('data', (d: unknown) => {
    const data: Wire | null = typeof d === 'string' ? d : d instanceof ArrayBuffer ? new Uint8Array(d) : ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : null
    if (data === null) return
    if (onMsg) onMsg(data)
    else queue.push(data)
  })
  conn.on('close', closed)
  conn.on('error', closed)
  return {
    get open() {
      return open
    },
    send(d) {
      if (!open) return
      try {
        conn.send(d)
      } catch {
        closed()
      }
    },
    onMessage(fn) {
      onMsg = fn
      for (const d of queue.splice(0)) fn(d)
    },
    onClose(fn) {
      onClose = fn
    },
    close() {
      conn.close()
      closed()
    },
  }
}

function errType(e: unknown): string {
  return e && typeof e === 'object' && 'type' in e ? String((e as { type: unknown }).type) : ''
}

/** Open a room on the broker under a fresh code, picking another code if one is taken. */
export async function openRoom(): Promise<RoomEndpoint> {
  const Peer = await loadPeer()
  for (let attempt = 0; attempt < OPEN_ROOM_TRIES; attempt++) {
    const code = newRoomCode()
    const peer = new Peer(peerIdFor(code))
    const result = await new Promise<'open' | 'taken' | 'failed'>((resolve) => {
      const t = setTimeout(() => resolve('failed'), JOIN_TIMEOUT_MS)
      peer.once('open', () => { clearTimeout(t); resolve('open') })
      peer.once('error', (e) => { clearTimeout(t); resolve(errType(e) === 'unavailable-id' ? 'taken' : 'failed') })
    })
    if (result === 'taken') {
      peer.destroy()
      continue
    }
    if (result === 'failed') {
      peer.destroy()
      throw new NetError(NET_TEXT.brokerDown)
    }
    let closed = false
    let onConn: ((t: Transport) => void) | null = null
    peer.on('connection', (conn) => {
      if (closed) {
        conn.close()
        return
      }
      // Only our own kind of connection: anything else is closed straight away.
      if (conn.serialization !== 'raw' || !conn.reliable) {
        conn.close()
        return
      }
      const t = wrap(conn)
      conn.on('open', () => onConn?.(t))
    })
    // Losing the broker leaves open connections working; reconnect so new guests can still join.
    peer.on('disconnected', () => {
      if (!closed && !peer.destroyed) setTimeout(() => !closed && !peer.destroyed && peer.reconnect(), 3000)
    })
    return {
      code,
      onConnection(fn) {
        onConn = fn
      },
      close() {
        closed = true
        peer.destroy()
      },
    }
  }
  throw new NetError(NET_TEXT.brokerDown)
}

/** Connect to the room with this code. Fails with one of the spec's messages. */
export async function joinRoom(code: string): Promise<Transport> {
  const Peer = await loadPeer()
  const peer = new Peer()
  return new Promise<Transport>((resolve, reject) => {
    let settled = false
    const fail = (text: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      peer.destroy()
      reject(new NetError(text))
    }
    const timer = setTimeout(() => fail(NET_TEXT.noConnect), JOIN_TIMEOUT_MS)
    peer.on('error', (e) => fail(errType(e) === 'peer-unavailable' ? NET_TEXT.notFound : NET_TEXT.noConnect))
    peer.once('open', () => {
      const conn = peer.connect(peerIdFor(code), CONNECTION)
      const t = wrap(conn, () => peer.destroy())
      conn.once('open', () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        // The broker isn't needed once the direct link is up.
        peer.disconnect()
        resolve(t)
      })
    })
  })
}
