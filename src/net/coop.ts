// The co-op entry points the UI calls: open a room for this town, or join a friend's
// (online-coop spec). PeerJS loads only from here, and only when one of these is called.
import type { Session } from '../game/session'
import { getPrefs, setPrefs } from '../game/settings'
import { tipAction } from '../game/tips'
import { cleanName } from '../sim/features/players'
import { joinGame, type GuestGame } from './guest'
import { startHosting, type HostLink } from './host'
import { normaliseCode } from './roomCode'
import { NET_TEXT, NetError } from './transport'

export { NET_TEXT, NetError } from './transport'
export type { GuestGame } from './guest'
export type { HostLink } from './host'
export { MAX_GUESTS } from './host'
export { normaliseCode } from './roomCode'

/** This device's random id, so a guest who comes back is recognised (online-coop spec, Drop in and drop out). */
export function deviceKey(): string {
  const KEY = 'cozy-town:device'
  try {
    let k = localStorage.getItem(KEY)
    if (!k) {
      k = crypto.randomUUID()
      localStorage.setItem(KEY, k)
    }
    return k
  } catch {
    return crypto.randomUUID()
  }
}

/** The name remembered on this device, or the default. */
export const rememberedName = (fallback = 'Mayor'): string => getPrefs().playerName || fallback

/**
 * Invite friends: name the host, open a room on the broker and start relaying. Resolves with the
 * room (its code, roster and Stop inviting), already attached to the session.
 */
export async function inviteFriends(session: Session, hostName: string): Promise<HostLink> {
  if (session.net) return session.net as HostLink
  const name = cleanName(hostName)
  setPrefs({ playerName: name })
  session.send({ type: 'playerJoin', name, character: '', key: null })
  if (session.runner.paused) session.sim.flush()
  const { openRoom } = await import('./peerTransport')
  const room = await openRoom()
  const link = startHosting(session, room, { build: __BUILD_ID__ })
  session.setNet(link)
  tipAction(session, 'roomOpened')
  return link
}

/** Join a friend's town by code. Rejects with a NetError carrying the message to show. */
export async function joinFriend(opts: { code: string; name: string; character: string }): Promise<GuestGame> {
  const code = normaliseCode(opts.code)
  if (!code) throw new NetError(NET_TEXT.badCode)
  const name = cleanName(opts.name)
  setPrefs({ playerName: name, guestCharacter: opts.character })
  const { joinRoom } = await import('./peerTransport')
  const t = await joinRoom(code)
  const game = await joinGame(t, { build: __BUILD_ID__, key: deviceKey(), name, character: opts.character })
  tipAction(game.session, 'joinedAsGuest')
  return game
}
