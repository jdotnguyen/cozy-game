// The whole town for a joining guest: gzip with the browser's CompressionStream, cut into chunks
// that fit a data-channel message (online-coop design, Decision 2).
import type { GameState } from '../sim/types'

export const CHUNK_BYTES = 16 * 1024

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream))
  return new Uint8Array(await out.arrayBuffer())
}

/** The state's text, taken at once (the town keeps changing while it compresses). */
export function snapshotText(s: GameState): string {
  const { rng: _rng, ...rest } = s
  return JSON.stringify(rest)
}

/** The state as gzip-compressed chunks of at most CHUNK_BYTES. */
export async function encodeSnapshot(s: GameState | string): Promise<Uint8Array[]> {
  const text = typeof s === 'string' ? s : snapshotText(s)
  const gz = await pipe(new TextEncoder().encode(text), new CompressionStream('gzip'))
  const chunks: Uint8Array[] = []
  for (let i = 0; i < gz.length; i += CHUNK_BYTES) chunks.push(gz.slice(i, i + CHUNK_BYTES))
  return chunks
}

/** Rebuild the state from its chunks, in order. Guests get a fixed random state; they never simulate. */
export async function decodeSnapshot(chunks: Uint8Array[]): Promise<GameState> {
  const total = chunks.reduce((n, c) => n + c.length, 0)
  const all = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.length
  }
  const text = new TextDecoder().decode(await pipe(all, new DecompressionStream('gzip')))
  const s = JSON.parse(text) as GameState
  s.rng = { a: 0, b: 0, c: 0, d: 0 }
  return s
}
