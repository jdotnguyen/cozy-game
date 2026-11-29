// online-coop spec, end to end over the loopback transport: hosting, joining, relaying commands,
// staying in step, dropping in and out, and the host leaving.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSession, type Session } from '../game/session'
import { countItem } from '../sim/inventory'
import { addTree, freeSpot, makeSim, P } from '../sim/testing'
import { TUNING } from '../sim/tuning'
import { joinGame, type GuestGame } from './guest'
import { startHosting, type HostLink } from './host'
import { createLoopbackRoom, type LoopbackEnd } from './loopback'
import { encode } from './protocol'
import { NET_TEXT } from './transport'

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] }))
afterEach(() => vi.useRealTimers())

const BUILD = 'test+1'
const FRAME = 50

interface World {
  host: Session
  link: HostLink
  room: ReturnType<typeof createLoopbackRoom>
  guests: GuestGame[]
}

function hostTown(seed = 'COOP', delayMs = 5, unlocked = false): World {
  const host = createSession(makeSim(seed, { everythingUnlocked: unlocked }).getState())
  const room = createLoopbackRoom('KTRBWE', { delayMs })
  const link = startHosting(host, room, { build: BUILD, now: Date.now })
  host.setNet(link)
  return { host, link, room, guests: [] }
}

/** Run every game for `ms` of wall time, a frame at a time. */
async function play(w: World, ms: number) {
  for (let t = 0; t < ms; t += FRAME) {
    w.host.alpha = w.host.runner.advance(FRAME)
    w.host.pumpEvents()
    for (const g of w.guests) {
      g.session.alpha = g.session.runner.advance(FRAME)
      g.session.pumpEvents()
    }
    await vi.advanceTimersByTimeAsync(FRAME)
  }
}

async function join(w: World, key: string, name = 'Sam', build = BUILD): Promise<GuestGame> {
  let end: LoopbackEnd
  try {
    end = w.room.connect()
  } catch {
    throw new Error(NET_TEXT.notFound)
  }
  const p = joinGame(end, { build, key, name, character: 'characterMaleB' }, { now: Date.now })
  const box: { result: GuestGame | Error | null } = { result: null }
  p.then((g) => (box.result = g), (e: Error) => (box.result = e))
  for (let i = 0; i < 100 && !box.result; i++) await play(w, FRAME)
  const result = box.result as GuestGame | Error | null
  if (!result) throw new Error('join timed out')
  if (result instanceof Error) throw result
  w.guests.push(result)
  ends.set(result, end)
  return result
}

const keyOf = (n: number) => `device-key-${n}`
/** Each guest's own end of the link, for tests that write raw messages or cut the network. */
const ends = new WeakMap<GuestGame, LoopbackEnd>()

describe('hosting and joining', () => {
  it('Join by code: the guest appears by the Town Square as Sam, with their character, for everyone', async () => {
    const w = hostTown()
    const g = await join(w, keyOf(1))
    const me = g.session.state().players[g.session.playerId]!
    expect(g.session.playerId).toBe('g1')
    expect(me).toMatchObject({ name: 'Sam', character: 'characterMaleB', away: false })
    expect(w.host.state().players.g1?.name).toBe('Sam')
    expect(w.link.roster().map((r) => [r.name, r.colour])).toEqual([['Mayor', 'reward'], ['Sam', 'info']])
    await play(w, 200)
    expect(g.link.roster().map((r) => r.name)).toEqual(['Mayor', 'Sam'])
    // Join notice for the host, not for Sam.
    expect(w.host.ui.notices.map((n) => n.text)).toContain('Sam joined')
    expect(g.session.ui.notices.map((n) => n.text)).not.toContain('Sam joined')
  })

  it('Three players: colours go sun, sky, coral in join order', async () => {
    const w = hostTown()
    await join(w, keyOf(1), 'Sam')
    await join(w, keyOf(2), 'Kim')
    expect(w.link.roster().map((r) => r.colour)).toEqual(['reward', 'info', 'danger'])
  })

  it('Town is full: a 4th guest is turned away', async () => {
    const w = hostTown()
    for (let i = 1; i <= 3; i++) await join(w, keyOf(i), `G${i}`)
    await expect(join(w, keyOf(4), 'Late')).rejects.toThrow(NET_TEXT.full)
    expect(Object.keys(w.host.state().players)).toHaveLength(4)
  })

  it('a different game version is refused with the version message', async () => {
    const w = hostTown()
    await expect(join(w, keyOf(1), 'Sam', 'other+2')).rejects.toThrow(NET_TEXT.version)
    expect(Object.keys(w.host.state().players)).toEqual([P])
  })

  it('Wrong code: no room, no town', async () => {
    const w = hostTown()
    w.room.close()
    await expect(join(w, keyOf(1))).rejects.toThrow(NET_TEXT.notFound)
  })

  it('a host paused alone lets a guest in, and the town unpauses', async () => {
    const w = hostTown()
    w.host.setUi({ paused: true })
    expect(w.host.runner.paused).toBe(true)
    await join(w, keyOf(1))
    expect(w.host.runner.paused).toBe(false)
  })
})

describe('the host’s town is the truth', () => {
  it('Guest builds: the blueprint appears for everyone, paid from shared coins', async () => {
    const w = hostTown('BUILD', 5, true)
    const s = w.host.state()
    s.coins = 500
    const g = await join(w, keyOf(1))
    const [x, z] = freeSpot(s, 'cottage')
    g.session.send({ type: 'placeBlueprint', building: 'cottage', x, z, rot: 0 })
    await play(w, 300)
    const bp = Object.values(s.entities).find((e) => e.kind === 'blueprint')
    expect(bp).toBeDefined()
    expect(g.session.state().entities[bp!.id]).toMatchObject({ kind: 'blueprint' })
  })

  it('Guest cannot act as someone else: a command naming the host is applied as the guest', async () => {
    const w = hostTown('SPOOF')
    const g = await join(w, keyOf(1))
    // A hand-made message that names the host's player.
    ends.get(g)!.send(encode({ v: 1, t: 'cmd', seq: 99, cmd: { type: 'selectSlot', slot: 3, playerId: P } as never }))
    await play(w, 200)
    expect(w.host.state().players.g1?.activeSlot).toBe(3)
    expect(w.host.state().players[P]?.activeSlot).toBe(0)
  })

  it('Rejection shown to the guest: only the guest sees why (placing what the town can’t build yet)', async () => {
    const w = hostTown('REJECT') // cottages aren't unlocked yet in a new town
    const s = w.host.state()
    s.coins = 0
    const g = await join(w, keyOf(1))
    const [x, z] = freeSpot(s, 'cottage')
    g.session.send({ type: 'placeBlueprint', building: 'cottage', x, z, rot: 0 })
    await play(w, 300)
    const guestNotices = g.session.ui.notices.map((n) => n.text)
    expect(guestNotices.length).toBeGreaterThan(0)
    expect(guestNotices.some((t) => /not unlocked/i.test(t))).toBe(true)
    expect(w.host.ui.notices.map((n) => n.text).filter((t) => /not unlocked/i.test(t))).toEqual([])
  })

  it('Same town for everyone: the host chops a tree, and the guest sees it fall, with the event', async () => {
    const w = hostTown('CHOP')
    const s = w.host.state()
    const p = s.players[P]!
    const t = addTree(s, Math.floor(p.x) + 1, Math.floor(p.z))
    const g = await join(w, keyOf(1))
    const seen: string[] = []
    g.session.onEvents((ev) => seen.push(...ev.map((e) => e.type)))
    for (let i = 0; i < TUNING.chopsPerTree; i++) {
      w.host.send({ type: 'interact', targetId: t.id })
      await play(w, 600)
    }
    expect(s.entities[t.id]).toMatchObject({ stage: 'stump' })
    expect(g.session.state().entities[t.id]).toMatchObject({ stage: 'stump' })
    expect(seen).toContain('treeFelled')
  })

  it('a guest crafts or picks up into their own backpack; pickup events reach only them', async () => {
    const w = hostTown('OWNBAG')
    const s = w.host.state()
    const g = await join(w, keyOf(1))
    const me = s.players.g1!
    const t = addTree(s, Math.floor(me.x) + 1, Math.floor(me.z))
    const hostSaw: string[] = []
    w.host.onEvents((ev) => hostSaw.push(...ev.filter((e) => e.type === 'pickup').map((e) => (e as { playerId: string }).playerId)))
    for (let i = 0; i < TUNING.chopsPerTree; i++) {
      g.session.send({ type: 'interact', targetId: t.id })
      await play(w, 600)
    }
    for (const e of Object.values(s.entities)) {
      if (e.kind !== 'pile') continue
      g.session.send({ type: 'interact', targetId: e.id })
      await play(w, 600)
    }
    expect(countItem(s.players.g1!.backpack, 'log')).toBeGreaterThan(0)
    expect(countItem(s.players[P]!.backpack, 'log')).toBe(0)
    expect(countItem(g.session.state().players.g1!.backpack, 'log')).toBe(countItem(s.players.g1!.backpack, 'log'))
  })

  it('Garbage message: the host ignores it and carries on', async () => {
    const w = hostTown('GARBAGE')
    const g = await join(w, keyOf(1))
    const tick = w.host.state().tick
    // Straight onto the wire, past the guest session.
    const raw = ends.get(g)!
    raw.send('{{{ not json')
    raw.send(encode({ v: 1, t: 'cmd', seq: 1, cmd: { type: 'setTownSetting', key: 'x', value: 1 } as never }))
    await play(w, 300)
    expect(w.host.state().tick).toBeGreaterThan(tick)
    expect(w.link.guests).toBe(1)
  })
})

describe('staying in step', () => {
  it('Responsive walking at 150 ms round trip: walking starts at once and settles without a snap', async () => {
    const w = hostTown('WALK', 75)
    const g = await join(w, keyOf(1))
    const me = () => g.session.state().players.g1!
    const start = { x: me().x, z: me().z }
    g.session.send({ type: 'setMoveInput', x: 0, y: 1 })
    await play(w, FRAME * 2)
    // Within two frames (one sim tick of local time) the guest is walking on their own screen,
    // before the host's update could have come back (150 ms round trip).
    expect(Math.hypot(me().x - start.x, me().z - start.z)).toBeGreaterThan(0)
    let maxJump = 0
    let prev = { x: me().x, z: me().z }
    for (let i = 0; i < 20; i++) {
      await play(w, FRAME)
      maxJump = Math.max(maxJump, Math.hypot(me().x - prev.x, me().z - prev.z))
      prev = { x: me().x, z: me().z }
    }
    g.session.send({ type: 'setMoveInput', x: 0, y: 0 })
    for (let i = 0; i < 30; i++) {
      await play(w, FRAME)
      maxJump = Math.max(maxJump, Math.hypot(me().x - prev.x, me().z - prev.z))
      prev = { x: me().x, z: me().z }
    }
    const host = w.host.state().players.g1!
    expect(Math.hypot(me().x - host.x, me().z - host.z)).toBeLessThan(0.3)
    // No visible snap: no frame moves further than walking speed allows (plus a little settling).
    expect(maxJump).toBeLessThan((TUNING.playerSpeed * 2 * FRAME) / 1000)
  })
})

describe('drop in and drop out', () => {
  it('Rejoin keeps the backpack: 12 logs, same player, where they left', async () => {
    const w = hostTown('REJOIN')
    const g = await join(w, keyOf(1))
    const s = w.host.state()
    s.players.g1!.backpack[0] = { item: 'log', qty: 12 }
    await play(w, 200)
    g.link.close()
    w.guests = []
    await play(w, 300)
    expect(s.players.g1!.away).toBe(true)
    expect(w.host.ui.notices.map((n) => n.text)).toContain('Sam left')
    const again = await join(w, keyOf(1))
    expect(again.session.playerId).toBe('g1')
    expect(countItem(again.session.state().players.g1!.backpack, 'log')).toBe(12)
  })

  it('Lost connection: after 10 seconds of silence the guest disappears for everyone', async () => {
    const w = hostTown('SILENT')
    const g = await join(w, keyOf(1))
    const ended: (string | null)[] = []
    g.link.onEnd((m) => ended.push(m))
    // The guest's network goes down: nothing more either way.
    ends.get(g)!.cut()
    await play(w, 9500)
    expect(w.host.state().players.g1?.away).toBe(false)
    await play(w, 1000)
    expect(w.host.state().players.g1?.away).toBe(true)
    expect(w.host.ui.notices.map((n) => n.text)).toContain('Sam left')
    expect(ended).toEqual([NET_TEXT.hostClosed])
  })

  it('Remove a guest: they get the message, disappear, and cannot rejoin with the same code', async () => {
    const w = hostTown('KICK')
    const g = await join(w, keyOf(1))
    const ended: (string | null)[] = []
    g.link.onEnd((m) => ended.push(m))
    w.link.removeGuest!('g1')
    await play(w, 500)
    expect(ended).toEqual([NET_TEXT.removed])
    expect(w.host.state().players.g1?.away).toBe(true)
    w.guests = []
    await expect(join(w, keyOf(1))).rejects.toThrow(NET_TEXT.removed)
  })

  it('Stop inviting: both guests go back with "The host closed the town", and the code stops working', async () => {
    const w = hostTown('STOP')
    const a = await join(w, keyOf(1), 'Sam')
    const b = await join(w, keyOf(2), 'Kim')
    const ended: (string | null)[] = []
    a.link.onEnd((m) => ended.push(m))
    b.link.onEnd((m) => ended.push(m))
    w.link.close()
    await play(w, 500)
    expect(ended).toEqual([NET_TEXT.hostClosed, NET_TEXT.hostClosed])
    expect(w.room.closed).toBe(true)
    expect(w.host.mode).toBe('solo')
  })

  it('Host closes the tab (no goodbye): within 10 seconds the guest is told the host closed the town', async () => {
    const w = hostTown('VANISH')
    const g = await join(w, keyOf(1))
    const ended: (string | null)[] = []
    g.link.onEnd((m) => ended.push(m))
    ends.get(g)!.cut()
    await play(w, 9500)
    expect(ended).toEqual([])
    await play(w, 1000)
    expect(ended).toEqual([NET_TEXT.hostClosed])
  })
})

describe('review fixes from the browser playtest', () => {
  it('removing the only guest while the host’s menu is open still takes them out of the world', async () => {
    const w = hostTown('KICKPAUSED')
    await join(w, keyOf(1))
    w.host.setUi({ paused: true })
    expect(w.host.runner.paused).toBe(false) // a guest is in: the menu doesn't pause
    w.link.removeGuest!('g1')
    w.guests = []
    await play(w, 300)
    expect(w.host.runner.paused).toBe(true) // alone again: the open menu pauses
    expect(w.host.state().players.g1?.away).toBe(true)
    expect(w.host.ui.notices.map((n) => n.text)).toContain('Sam left')
  })
})
