// game-simulation spec: players join and leave a running town; away players are out of the world;
// settings spec: only the host changes town settings (online-coop).
import { describe, expect, it } from 'vitest'
import { countItem } from '../inventory'
import { createSim, serialize } from '../sim'
import { townSquare } from '../square'
import { addTree, blankTown, exec, makeSim, P, rejection, run } from '../testing'
import { TUNING } from '../tuning'
import type { Command, GameState, Player } from '../types'
import { distanceToEntity } from '../world'
import { HOST_ONLY_SETTINGS } from '../townSettings'
import { atTime } from '../testing'
import { timeOfDay } from '../time'

const join = (key: string | null, name = 'Sam', character = 'characterMaleB'): Command => ({ type: 'playerJoin', playerId: P, name, character, key })
const guestByKey = (s: GameState, key: string): Player => Object.values(s.players).find((p) => p.key === key)!

describe('players join and leave', () => {
  it('Join mid-day: a new player stands on a free square tile with an empty backpack, and the day carries on', () => {
    const sim = makeSim('JOIN')
    const s = sim.getState()
    atTime(s, 0.5)
    const before = timeOfDay(s)
    const ev = exec(sim, join('dev-sam'))
    expect(rejection(ev)).toBeUndefined()
    const g = guestByKey(s, 'dev-sam')
    expect(g).toMatchObject({ id: 'g1', name: 'Sam', character: 'characterMaleB', away: false })
    expect(g.backpack.every((sl) => sl === null)).toBe(true)
    const sq = townSquare(s)!
    expect(g.x).toBeGreaterThanOrEqual(sq.x)
    expect(g.x).toBeLessThanOrEqual(sq.x + sq.w)
    expect(g.z).toBeGreaterThanOrEqual(sq.z)
    expect(g.z).toBeLessThanOrEqual(sq.z + sq.d)
    expect(Math.hypot(g.x - s.players[P]!.x, g.z - s.players[P]!.z)).toBeGreaterThanOrEqual(0.5)
    expect(ev).toContainEqual({ type: 'playerJoined', playerId: 'g1', name: 'Sam', rejoin: false })
    expect(timeOfDay(s)).toBeGreaterThan(before)
  })

  it('Rejoin: an away player with 12 logs comes back as the same player, with 12 logs, where they were', () => {
    const sim = makeSim('REJOIN')
    const s = sim.getState()
    exec(sim, join('dev-sam'))
    const g = guestByKey(s, 'dev-sam')
    g.backpack[0] = { item: 'log', qty: 12 }
    g.x += 1
    const at = [g.x, g.z]
    const left = exec(sim, { type: 'playerLeave', playerId: P, guestId: g.id })
    expect(left).toContainEqual({ type: 'playerLeft', playerId: g.id, name: 'Sam' })
    expect(g.away).toBe(true)
    const back = exec(sim, join('dev-sam', 'Sammy'))
    expect(back).toContainEqual({ type: 'playerJoined', playerId: g.id, name: 'Sammy', rejoin: true })
    expect(Object.keys(s.players)).toEqual(['p1', 'g1'])
    expect(g).toMatchObject({ away: false, name: 'Sammy' })
    expect(countItem(g.backpack, 'log')).toBe(12)
    expect([g.x, g.z]).toEqual(at)
  })

  it('a second guest gets the next id; a guest already in town cannot join twice', () => {
    const sim = makeSim('TWO')
    const s = sim.getState()
    exec(sim, join('a'))
    exec(sim, join('b', 'Kim'))
    expect(guestByKey(s, 'b').id).toBe('g2')
    expect(rejection(exec(sim, join('a')))).toBe('That player is already in town')
  })

  it('only the host lets players in or out, and the host cannot leave', () => {
    const sim = makeSim('HOSTONLY')
    const s = sim.getState()
    exec(sim, join('a'))
    expect(rejection(exec(sim, { type: 'playerJoin', playerId: 'g1', name: 'X', character: 'c', key: 'z' }))).toBe('Only the host can let players in')
    expect(rejection(exec(sim, { type: 'playerLeave', playerId: 'g1', guestId: 'g1' }))).toBe('Only the host can do that')
    expect(rejection(exec(sim, { type: 'playerLeave', playerId: P, guestId: P }))).toBe('The host cannot leave their own town')
    expect(Object.keys(s.players)).toEqual(['p1', 'g1'])
  })

  it('a join with no key renames the host', () => {
    const sim = makeSim('RENAME')
    exec(sim, join(null, '  Robin   the  Mayor  '))
    expect(sim.getState().players[P]!.name).toBe('Robin the Mayor')
  })

  it('names are trimmed to 16 characters, and an empty name becomes Friend', () => {
    const sim = makeSim('NAMES')
    const s = sim.getState()
    exec(sim, join('a', 'A very long name indeed'))
    exec(sim, join('b', '   '))
    expect(guestByKey(s, 'a').name).toBe('A very long name')
    expect(guestByKey(s, 'b').name).toBe('Friend')
  })

  it('Two players act in one tick: both trees get a chop, and each player keeps their own logs', () => {
    const { sim, s, p } = blankTown('TWOCHOP')
    exec(sim, join('dev-sam'))
    const g = guestByKey(s, 'dev-sam')
    const t1 = addTree(s, 10, 10)
    const t2 = addTree(s, 20, 20)
    p.x = 9.5; p.z = 11.5
    g.x = 19.5; g.z = 21.5
    expect(distanceToEntity(t1, p.x, p.z)).toBeLessThanOrEqual(TUNING.interactReach)
    for (let i = 0; i < TUNING.chopsPerTree; i++) {
      p.cooldown = 0; g.cooldown = 0
      sim.submit({ type: 'interact', playerId: P, targetId: t1.id })
      sim.submit({ type: 'interact', playerId: g.id, targetId: t2.id })
      run(sim, 1)
    }
    expect(s.entities[t1.id]).toMatchObject({ stage: 'stump' })
    expect(s.entities[t2.id]).toMatchObject({ stage: 'stump' })
    // Each picks up the logs by their own tree.
    for (const e of Object.values(s.entities)) {
      if (e.kind !== 'pile') continue
      const who = Math.hypot(e.x - p.x, e.z - p.z) < 3 ? P : g.id
      p.cooldown = 0; g.cooldown = 0
      exec(sim, { type: 'interact', playerId: who, targetId: e.id })
    }
    expect(countItem(p.backpack, 'log')).toBeGreaterThan(0)
    expect(countItem(g.backpack, 'log')).toBeGreaterThan(0)
  })
})

describe('away players are out of the world', () => {
  function awayGuest() {
    const { sim, s, p } = blankTown('AWAY')
    exec(sim, join('dev-sam'))
    const g = guestByKey(s, 'dev-sam')
    g.x = 30.5; g.z = 30.5
    exec(sim, { type: 'playerLeave', playerId: P, guestId: g.id })
    return { sim, s, p, g }
  }

  it('Build where an away player stood: the blueprint is placed', () => {
    const { sim, s } = awayGuest()
    expect(rejection(exec(sim, { type: 'placeBlueprint', playerId: P, building: 'cottage', x: 29, z: 29, rot: 0 }))).toBeUndefined()
    expect(Object.values(s.entities).some((e) => e.kind === 'blueprint')).toBe(true)
  })

  it('commands from an away player are rejected, and they do not move', () => {
    const { sim, g } = awayGuest()
    const at = [g.x, g.z]
    expect(rejection(exec(sim, { type: 'setMoveInput', playerId: g.id, x: 1, y: 0 }))).toBe('That player has left the town')
    g.moveX = 1 // even with input left over, an away player stays put
    run(sim, 20)
    expect([g.x, g.z]).toEqual(at)
  })
})

describe('only the host changes town settings', () => {
  it('Guest command rejected: rebalancing stays on', () => {
    const sim = makeSim('SETTINGS')
    exec(sim, join('dev-sam'))
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: 'g1', key: 'morningRebalance', value: false }))).toBe(HOST_ONLY_SETTINGS)
    expect(sim.getState().settings.rules.morningRebalance).toBe(true)
    expect(rejection(exec(sim, { type: 'setTownSetting', playerId: P, key: 'morningRebalance', value: false }))).toBeUndefined()
    expect(sim.getState().settings.rules.morningRebalance).toBe(false)
  })
})

describe('determinism with two players', () => {
  const log: [number, Command][] = [
    [0, join('dev-sam')],
    [2, { type: 'setMoveInput', playerId: P, x: 0, y: 1 }],
    [2, { type: 'setMoveInput', playerId: 'g1', x: 1, y: 0 }],
    [40, { type: 'interact', playerId: 'g1' }],
    [60, { type: 'playerLeave', playerId: P, guestId: 'g1' }],
    [90, join('dev-sam', 'Sam again')],
    [100, { type: 'setMoveInput', playerId: 'g1', x: -1, y: -1 }],
    [150, { type: 'setMoveInput', playerId: P, x: 0, y: 0 }],
  ]
  function replay(seed: string): string {
    const sim = makeSim(seed)
    for (let t = 0; t < 200; t++) {
      for (const [at, cmd] of log) if (at === t) sim.submit(cmd)
      sim.tick()
    }
    return serialize(sim.getState())
  }

  it('the same seed and command log, with joins and leaves, gives byte-identical state', () => {
    const a = replay('DUO-1')
    expect(a).toBe(replay('DUO-1'))
    const s = createSim(JSON.parse(a)).getState()
    expect(s.players.g1).toMatchObject({ name: 'Sam again', away: false })
  })
})
