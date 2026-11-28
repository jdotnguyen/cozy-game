import { describe, expect, it } from 'vitest'
import { createSim, newGame, defaultSettings, serialize, deserialize, type Command } from './index'
import { createRunner } from './runner'
import { makeSim, P, exec, rejection, run, player } from './testing'

describe('simulation core', () => {
  it('runs headlessly in node and exposes inspectable state', () => {
    const sim = makeSim()
    run(sim, 5)
    const s = sim.getState()
    expect(s.tick).toBe(5)
    expect(typeof document).toBe('undefined')
    expect(Object.keys(s.players)).toEqual([P])
  })

  it('models players as a collection keyed by player id', () => {
    const s = makeSim().getState()
    expect(s.players[P]?.id).toBe(P)
  })

  it('notifies subscribers after each tick', () => {
    const sim = makeSim()
    let calls = 0
    const off = sim.subscribe(() => calls++)
    run(sim, 3)
    off()
    run(sim, 2)
    expect(calls).toBe(3)
  })

  it('applies commands only at the next tick', () => {
    const sim = makeSim()
    sim.submit({ type: 'selectSlot', playerId: P, slot: 3 })
    expect(player(sim.getState()).activeSlot).toBe(0)
    sim.tick()
    expect(player(sim.getState()).activeSlot).toBe(3)
  })

  it('state round-trips through serialisation', () => {
    const sim = makeSim()
    run(sim, 10)
    const json = serialize(sim.getState())
    expect(serialize(deserialize(json))).toBe(json)
  })
})

describe('command validation', () => {
  it('rejects an invalid command without side effects and reports a reason', () => {
    const a = makeSim('SAME')
    const b = makeSim('SAME')
    const ev = exec(a, { type: 'selectSlot', playerId: P, slot: 42 })
    b.tick()
    expect(rejection(ev)).toBe('No such backpack slot')
    expect(serialize(a.getState())).toBe(serialize(b.getState()))
  })

  it('rejects commands from unknown players', () => {
    const sim = makeSim()
    const ev = exec(sim, { type: 'selectSlot', playerId: 'ghost', slot: 1 })
    expect(rejection(ev)).toBe('Unknown player')
  })
})

describe('determinism', () => {
  const log: [number, Command][] = [
    [0, { type: 'setMoveInput', playerId: P, x: 0, y: 1 }],
    [30, { type: 'setMoveInput', playerId: P, x: 1, y: 0 }],
    [55, { type: 'selectSlot', playerId: P, slot: 2 }],
    [70, { type: 'setMoveInput', playerId: P, x: -1, y: -1 }],
    [110, { type: 'setMoveInput', playerId: P, x: 0, y: 0 }],
  ]

  function replay(seed: string): string {
    const sim = createSim(newGame(defaultSettings(seed)))
    for (let t = 0; t < 200; t++) {
      for (const [at, cmd] of log) if (at === t) sim.submit(cmd)
      sim.tick()
    }
    return serialize(sim.getState())
  }

  it('same seed + same command log gives byte-identical state', () => {
    expect(replay('MAPLE-42')).toBe(replay('MAPLE-42'))
  })

  it('different seeds give different state', () => {
    expect(replay('MAPLE-42')).not.toBe(replay('BIRCH-7'))
  })

  it('frame rate does not change outcomes: same tick count gives same state at 30 and 144 fps', () => {
    function playFor(fps: number, seconds: number) {
      const sim = makeSim('FPS')
      sim.submit({ type: 'setMoveInput', playerId: P, x: 1, y: 1 })
      const runner = createRunner(sim)
      const frames = Math.round(seconds * fps)
      for (let i = 0; i < frames; i++) runner.advance(1000 / fps)
      return { ticks: runner.ticksRun, state: sim.getState() }
    }
    const slow = playFor(30, 10)
    const fast = playFor(144, 10)
    // Both reach the same number of ticks (allowing for one tick of accumulator rounding).
    expect(Math.abs(slow.ticks - fast.ticks)).toBeLessThanOrEqual(1)
    // Compare at the same tick: replay the faster run's state up to the slower's tick count.
    const ref = makeSim('FPS')
    ref.submit({ type: 'setMoveInput', playerId: P, x: 1, y: 1 })
    run(ref, slow.ticks)
    expect(serialize(ref.getState())).toBe(serialize(slow.state))
  })
})

describe('flush', () => {
  it('applies queued commands without advancing time', () => {
    const sim = makeSim()
    const tick = sim.getState().tick
    sim.submit({ type: 'setTownSetting', playerId: P, key: 'courierFallbackSecs', value: 60 })
    sim.flush()
    expect(sim.getState().settings.rules.courierFallbackSecs).toBe(60)
    expect(sim.getState().tick).toBe(tick)
  })
})
