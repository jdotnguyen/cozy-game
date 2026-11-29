// online-coop: room codes, message checks, rate limit, patches and snapshots (design Decisions 2–4).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseSaveText } from '../game/saves'
import { createSim } from '../sim/sim'
import { addTree, exec, makeSim, P } from '../sim/testing'
import type { GameState } from '../sim/types'
import { applyPatch, createDiffer, toText, type Patch } from './diff'
import { checkGuestCommand, createRateLimit, encode, MAX_MESSAGE_BYTES, parseGuestMessage } from './protocol'
import { CODE_ALPHABET, newRoomCode, normaliseCode, peerIdFor } from './roomCode'
import { CHUNK_BYTES, decodeSnapshot, encodeSnapshot } from './snapshot'

describe('room codes', () => {
  it('are 6 capital letters with no I or O', () => {
    expect(CODE_ALPHABET).toHaveLength(24)
    expect(CODE_ALPHABET).not.toMatch(/[IO]/)
    for (let i = 0; i < 200; i++) expect(newRoomCode()).toMatch(/^[A-HJ-NP-Z]{6}$/)
  })

  it('use every letter evenly enough, skipping biased bytes', () => {
    const counts = new Map<string, number>()
    for (let i = 0; i < 2000; i++) for (const ch of newRoomCode()) counts.set(ch, (counts.get(ch) ?? 0) + 1)
    expect(counts.size).toBe(24)
    // Bytes 240–255 are never used: a source that only gives them would never finish, so feed a mix.
    let n = 0
    const code = newRoomCode((b) => b.map(() => (n++ % 2 ? 255 : 0)))
    expect(code).toBe('AAAAAA')
  })

  it('normalise case, spaces and dashes; reject what cannot be a code', () => {
    expect(normaliseCode('ktr bwe')).toBe('KTRBWE')
    expect(normaliseCode(' KTR-BWE ')).toBe('KTRBWE')
    expect(normaliseCode('KTRBW')).toBeNull()
    expect(normaliseCode('KTRBWO')).toBeNull()
    expect(peerIdFor('KTRBWE')).toBe('cozy-town-v1-KTRBWE')
  })
})

describe("guests' messages are checked", () => {
  const cmd = (c: unknown) => encode({ v: 1, t: 'cmd', seq: 1, cmd: c as never })

  it('Garbage message: invalid, oversized and unknown messages are dropped', () => {
    expect(parseGuestMessage('not json')).toBeNull()
    expect(parseGuestMessage('{"v":1,"t":"explode"}')).toBeNull()
    expect(parseGuestMessage('{"v":2,"t":"ping"}')).toBeNull()
    expect(parseGuestMessage(42)).toBeNull()
    expect(parseGuestMessage(`{"v":1,"t":"ping","pad":"${'x'.repeat(MAX_MESSAGE_BYTES)}"}`)).toBeNull()
    expect(parseGuestMessage('{"v":1,"t":"ping"}')).toEqual({ v: 1, t: 'ping' })
  })

  it('guests may not change town settings, the Notebook setting, or admit players', () => {
    expect(parseGuestMessage(cmd({ type: 'setTownSetting', key: 'morningRebalance', value: false }))).toBeNull()
    expect(parseGuestMessage(cmd({ type: 'setNotebookHidden', hidden: true }))).toBeNull()
    expect(parseGuestMessage(cmd({ type: 'playerJoin', name: 'x', character: 'c', key: 'k' }))).toBeNull()
    expect(parseGuestMessage(cmd({ type: 'playerLeave', guestId: 'g1' }))).toBeNull()
  })

  it('commands are rebuilt from known fields only, with no player id', () => {
    const m = parseGuestMessage(cmd({ type: 'setMoveInput', x: 1, y: 0, playerId: 'p1', extra: 'x' }))
    expect(m).toEqual({ v: 1, t: 'cmd', seq: 1, cmd: { type: 'setMoveInput', x: 1, y: 0 } })
    expect(checkGuestCommand({ type: 'interact' })).toEqual({ type: 'interact' })
    expect(checkGuestCommand({ type: 'interact', targetId: 'e12' })).toEqual({ type: 'interact', targetId: 'e12' })
  })

  it('wrong types, non-finite numbers and built-in member names are refused', () => {
    expect(checkGuestCommand({ type: 'setMoveInput', x: '1', y: 0 })).toBeNull()
    expect(checkGuestCommand({ type: 'selectSlot', slot: null })).toBeNull()
    expect(checkGuestCommand({ type: 'placeBlueprint', building: 'constructor', x: 1, z: 1, rot: 0 })).toBeNull()
    expect(checkGuestCommand({ type: 'placeBlueprint', building: '__proto__', x: 1, z: 1, rot: 0 })).toBeNull()
    expect(checkGuestCommand({ type: 'paintFloor', floor: 'path', tiles: [1, 'x'] })).toBeNull()
    expect(checkGuestCommand({ type: 'toString' })).toBeNull()
  })

  it('a hello needs a build, a device key, a name and a character', () => {
    expect(parseGuestMessage(encode({ v: 1, t: 'hello', build: 'b', key: 'abcdefgh-1', name: 'Sam', character: 'characterMaleB' }))).not.toBeNull()
    expect(parseGuestMessage('{"v":1,"t":"hello","build":"b","key":"short","name":"Sam","character":"c"}')).toBeNull()
  })

  it('the 61st command in a second is dropped, and the bucket refills', () => {
    const limit = createRateLimit(60)
    let ok = 0
    for (let i = 0; i < 61; i++) if (limit.take(1000)) ok++
    expect(ok).toBe(60)
    expect(limit.take(1000)).toBe(false)
    expect(limit.take(1100)).toBe(true) // 100 ms later, 6 more are allowed
  })

  it('a command that throws in the sim is rejected without stopping the town', () => {
    const sim = makeSim('THROW')
    const ev = exec(sim, { type: 'paintFloor', playerId: P, floor: 'path', tiles: null as never })
    expect(ev.some((e) => e.type === 'rejected')).toBe(true)
    sim.tick()
  })
})

/** The state as a guest should see it: rounded, without the random state. */
const view = (s: GameState) => {
  const { rng: _r, ...rest } = s
  return JSON.parse(toText(rest))
}

describe('patches', () => {
  it('snapshot + patches = the host state, through moving, chopping, building, joining and leaving', () => {
    const sim = makeSim('PATCH', { starterTown: true })
    const s = sim.getState()
    const guest = JSON.parse(JSON.stringify(s)) as GameState
    const differ = createDiffer(s)
    const p = s.players[P]!
    const t = addTree(s, Math.floor(p.x) + 1, Math.floor(p.z))
    let rnd = 7
    const next = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647
    for (let i = 0; i < 1200; i++) {
      if (i === 5) sim.submit({ type: 'playerJoin', playerId: P, name: 'Sam', character: 'characterMaleB', key: 'dev-sam' })
      if (i % 40 === 0) sim.submit({ type: 'setMoveInput', playerId: P, x: next() * 2 - 1, y: next() * 2 - 1 })
      if (i % 50 === 10) sim.submit({ type: 'setMoveInput', playerId: 'g1', x: next() * 2 - 1, y: next() * 2 - 1 })
      if (i % 30 === 0) sim.submit({ type: 'interact', playerId: P, targetId: t.id })
      if (i === 300) sim.submit({ type: 'paintFloor', playerId: P, floor: 'path', tiles: [5, 6, 7] })
      if (i === 900) sim.submit({ type: 'playerLeave', playerId: P, guestId: 'g1' })
      sim.tick()
      if (i % 2 === 1) applyPatch(guest, JSON.parse(differ.patch(s)) as Patch)
    }
    applyPatch(guest, JSON.parse(differ.patch(s)) as Patch)
    expect(view(guest)).toEqual(view(s))
    expect(guest.players.g1?.away).toBe(true)
  })

  it('an idle tick sends only what moves', () => {
    const sim = makeSim('IDLE')
    const s = sim.getState()
    const differ = createDiffer(s)
    sim.tick()
    const patch = JSON.parse(differ.patch(s)) as Patch
    expect(patch.tick).toBe(1)
    expect(patch.idx).toBeUndefined()
    expect(differ.patch(s)).toBe(`{"tick":1}`)
  })

  it('a removed entity is sent as null and removed on the guest', () => {
    const sim = makeSim('DEL')
    const s = sim.getState()
    const guest = JSON.parse(JSON.stringify(s)) as GameState
    const differ = createDiffer(s)
    const id = Object.keys(s.entities)[0]!
    delete s.entities[id]
    const patch = JSON.parse(differ.patch(s)) as Patch
    expect(patch.ents?.[id]).toBeNull()
    applyPatch(guest, patch)
    expect(guest.entities[id]).toBeUndefined()
  })
})

describe('snapshots', () => {
  it('round-trip the starter town in a few gzip chunks', async () => {
    const text = fs.readFileSync(path.join(__dirname, '../sim/fixtures/starter.v3.json'), 'utf8')
    const s = parseSaveText(text).state
    createSim(s).tick()
    const chunks = await encodeSnapshot(s)
    const bytes = chunks.reduce((n, c) => n + c.length, 0)
    expect(bytes).toBeLessThan(80 * 1024) // about 260 KB of JSON
    expect(chunks.length).toBe(Math.ceil(bytes / CHUNK_BYTES))
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(CHUNK_BYTES)
    const back = await decodeSnapshot(chunks)
    const { rng: _a, ...want } = s
    const { rng: _b, ...got } = back
    expect(got).toEqual(want)
  })
})
