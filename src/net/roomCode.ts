// Room codes (online-coop spec, Invite friends with a room code; design Decision 3).
// Six capital letters with no look-alikes (I, O): about 191 million codes.

export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
export const CODE_LENGTH = 6

/** A fresh random room code, from the platform's secure random source. */
export function newRoomCode(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  let code = ''
  // 240 is the largest multiple of 24 that fits in a byte: rejecting bytes above it keeps every letter equally likely.
  while (code.length < CODE_LENGTH) {
    for (const byte of random(new Uint8Array(16))) {
      if (byte >= 240) continue
      code += CODE_ALPHABET[byte % CODE_ALPHABET.length]
      if (code.length === CODE_LENGTH) break
    }
  }
  return code
}

/** What the player typed, as a code: any case, spaces and dashes ignored. Null if it can't be one. */
export function normaliseCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]+/g, '')
  if (code.length !== CODE_LENGTH) return null
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return null
  return code
}

/** The PeerJS id a host registers for a code. The version lets a later protocol use new ids. */
export const peerIdFor = (code: string): string => `cozy-town-v1-${code}`
